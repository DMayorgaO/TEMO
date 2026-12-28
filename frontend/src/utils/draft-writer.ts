type Reply = {status:string;revision?:string};
export class DraftWriter {
  private timer?: number;
  private pending?: Promise<void>;
  private latest='';
  private stopped=false;
  private failed=false;
  private next=0;
  private revision:string|null;
  private readonly send:(action:string, revision:string|null, draft?:unknown)=>Promise<Reply>;
  private readonly notify:(status:string)=>void;

  constructor(revision:string|null,send:DraftWriter['send'],notify:DraftWriter['notify']){
    this.revision=revision;
    this.send=send;
    this.notify=notify;
  }

  seed(data:unknown){
    this.latest=this.protectedJson=JSON.stringify(data);
    this.next=performance.now()+1100;
    this.notify('Borrador protegido');
  }

  private protectedJson='';
  change(data:unknown){
    const json=JSON.stringify(data);
    if(this.stopped||json===this.latest)return;
    this.latest=json;
    if(this.failed)return;
    this.notify('Guardando borrador…');
    this.schedule();
  }

  private schedule(){
    if(this.pending||this.stopped||this.failed)return;
    clearTimeout(this.timer);
    this.timer=window.setTimeout(()=>{
      const snapshot=this.latest;
      this.pending=this.send('save',this.revision,JSON.parse(snapshot)).then(reply=>{
        if(reply.status!=='saved'||!reply.revision)throw Error();
        this.revision=reply.revision;
        this.protectedJson=snapshot;
        if(!this.stopped && snapshot===this.latest)this.notify('Borrador protegido');
      }).catch(()=>{
        this.failed=true;
        if(!this.stopped)this.notify('Borrador sin confirmar. Revise antes de continuar.');
      }).finally(()=>{
        this.pending=undefined;
        this.next=performance.now()+1100;
        if(snapshot!==this.latest)this.schedule();
      });
    },Math.max(650,this.next-performance.now()));
  }

  stop(){this.stopped=true;clearTimeout(this.timer);}
  async flush(){
    const expected=this.latest;
    if(this.failed||(!this.pending&&expected&&this.protectedJson===expected)){
      this.protectedJson="";
      this.failed=false;
      this.schedule();
    }
    while(!this.stopped && !this.failed && this.latest===expected){
      if(this.pending)await this.pending;
      else if(this.protectedJson===expected)return;
      else await new Promise(resolve=>setTimeout(resolve,80));
    }
    throw Error('No se confirmó el borrador. Reintente o revise si cambió en otra pestaña.');
  }
  async discard(){
    this.stop();
    try {
    await this.pending;
    if(this.failed&&!this.revision)throw Error();
    if(this.revision && (await this.send('discard',this.revision)).status!=='discarded')throw Error();
    }catch(error){
      this.stopped=false;this.failed=true;
      this.notify('Borrador sin confirmar. Revise antes de continuar.');
      throw error;
    }
  }
}
