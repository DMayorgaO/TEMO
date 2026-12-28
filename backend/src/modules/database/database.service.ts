import { randomUUID } from 'node:crypto';
import { assertReportConnected } from '../../common/report-disconnect';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { buildDatabaseOptions } from '../../config/database.config';
import { assertSessionOperationActive } from '../../common/session-operation-scope';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;
  private readonly logger = new Logger(DatabaseService.name);

  constructor(config: ConfigService) {
    this.pool = new Pool(buildDatabaseOptions(config));
    // Idle disconnections are emitted outside query promises; do not log connection details.
    this.pool.on('error', () => {
      this.logger.warn('Se descarto una conexion inactiva de base de datos.');
    });
  }

  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = [],
    report?: AbortSignal,
  ): Promise<QueryResult<T>> {
    if (report) return this.transaction(client => client.query<T>(text, params), report);
    return this.pool.query<T>(text, params);
  }

  async transaction<T>(work: (client: PoolClient) => Promise<T>, report?: AbortSignal): Promise<T> {
    assertReportConnected(report);
    assertSessionOperationActive();
    const client = await this.pool.connect();
    if (report?.aborted) {
      client.release();
      assertReportConnected(report);
    }
    let discard = false;
    const onClientError = () => {
      discard = true;
      this.logger.warn('Se interrumpio una conexion transaccional de base de datos.');
    };
    client.on('error', onClientError);
    try {
      assertSessionOperationActive();
      assertReportConnected(report);
      await client.query(report ? 'BEGIN READ ONLY' : 'BEGIN');
      assertSessionOperationActive();
      assertReportConnected(report);
      const result = await work(report ? this.reportClient(client, report) : client);
      assertReportConnected(report);
      // A request may have expired while queued or waiting for SQL locks.
      // Reject before COMMIT so operation, receipt and audit roll back together.
      assertSessionOperationActive();
      // PostgreSQL answers COMMIT with command=ROLLBACK when an earlier SQL
      // error was caught by the callback but left the transaction aborted.
      // A resolved query promise alone does not confirm the operation.
      if (discard) throw new Error('No fue posible confirmar la transaccion de base de datos.');
      let confirmation: QueryResult;
      try { confirmation = await client.query('COMMIT'); }
      catch (error) {
        // A transport failure while committing can leave the outcome uncertain.
        // Discard this connection, preserve the error and never replay work.
        discard = true;
        throw error;
      }
      if (confirmation.command !== 'COMMIT') {
        throw new Error('No fue posible confirmar la transaccion de base de datos.');
      }
      return result;
    } catch (error) {
      try { await client.query('ROLLBACK'); }
      catch { discard = true; }
      throw error;
    } finally {
      client.release(discard);
      client.removeListener('error', onClientError);
    }
  }

  // Use only for the explicitly opted-in read-only transaction. Keep its backend
  // pinned until any cancellation attempt has settled, even behind a pooler.
  private reportClient(client: PoolClient, signal: AbortSignal): PoolClient {
    const query = async (sql: string, params?: unknown[]) => {
      assertReportConnected(signal);
      const marker = '/*temo-read-' + randomUUID() + '*/';
      let cancellation: Promise<unknown> | undefined;
      const cancel = () => {
        // Never queue behind the read being cancelled, or increase the pool size.
        if (!this.pool.idleCount || this.pool.waitingCount) return;
        cancellation = this.pool.query(
          `select pg_catalog.pg_cancel_backend(pid) from pg_catalog.pg_stat_activity
           where datname=current_database() and usename=current_user and state='active'
             and pid<>pg_backend_pid() and left(query,length($1::text))=$1`, [marker],
        ).catch(() => {
          this.logger.warn('No se pudo interrumpir la lectura. Se mantiene el límite SQL.');
        });
      };
      signal.addEventListener('abort', cancel, { once: true });
      try {
        const result = await client.query(marker + ' ' + sql, params);
        assertReportConnected(signal);
        return result;
      } catch (error) {
        assertReportConnected(signal);
        throw error;
      } finally {
        signal.removeEventListener('abort', cancel);
        await cancellation;
      }
    };
    return new Proxy(client, {
      get(target, key) {
        return key === 'query' ? query : Reflect.get(target, key);
      },
    });
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
