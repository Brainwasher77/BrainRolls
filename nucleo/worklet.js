function de64(s){const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',m={};for(let i=0;i<64;i++)m[A[i]]=i;const n=s.replace(/=+$/,'').length,o=new Uint8Array(n*3>>2);let b=0,k=0,j=0;for(let i=0;i<n;i++){b=b<<6|m[s[i]];k+=6;if(k>=8){k-=8;o[j++]=b>>k&255}}return o}
class Fx extends AudioWorkletProcessor{
  constructor(){super();this.x=new WebAssembly.Instance(new WebAssembly.Module(de64(WASM))).exports;this.x.iniciar(sampleRate);const b=this.x.memory.buffer;this.L=new Float32Array(b,this.x.izq(),128);this.R=new Float32Array(b,this.x.der(),128);this.t={bpm:120,beat:0,c:0};
    this.port.onmessage=({data:d})=>{if(d.p)for(const k in d.p)this.x.poner(+k,d.p[k]);if(d.t){this.t=d.t;this.x.bpm(d.t.bpm)}}}
  process([e],[s]){const n=s[0].length;if(e[0]){this.L.set(e[0]);this.R.set(e[1]||e[0])}else{this.L.fill(0);this.R.fill(0)}
    this.x.bloque(n,this.t.beat+(currentTime-this.t.c)*this.t.bpm/60);s[0].set(this.L.subarray(0,n));if(s[1])s[1].set(this.R.subarray(0,n));return true}
}
registerProcessor('fx',Fx);
