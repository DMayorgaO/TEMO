import { BatchDraftGateway } from './batch-draft-gateway';
import { Module } from '@nestjs/common';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';

@Module({
  exports:[BatchDraftGateway],
  controllers: [TransactionsController],
  providers: [TransactionsService, BatchDraftGateway],
})
export class TransactionsModule {}
