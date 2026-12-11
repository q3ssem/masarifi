// UI-only scroll hysteresis; manual collapse never gets overridden by automatic scrolling.
export function dockScroll(state,rawY,{enabled=true,engaged=false}={}){
 const y=Number.isFinite(rawY)?Math.max(0,rawY):state.lastY;
 const next={...state,lastY:y};
 if(!enabled||!engaged||state.manual){next.travel=0;return next;}
 if(y<=16){next.collapsed=false;next.travel=0;return next;}
 const delta=y-state.lastY;if(Math.abs(delta)<1)return next;
 next.travel=(Math.sign(delta)===Math.sign(state.travel)?state.travel:0)+delta;
 if(!state.collapsed&&y>88&&next.travel>=64){next.collapsed=true;next.travel=0;}
 else if(state.collapsed&&next.travel<=-32){next.collapsed=false;next.travel=0;}
 return next;
}
