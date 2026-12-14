/** Remove portions of a wall edge shared with another equal-height footprint. */
export function exposedWallSegments(a,b,neighbors){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
 let intervals=[[0,1]];
 for(const roof of neighbors)for(let i=0;i<roof.length;i++){
  const c=roof[i],d=roof[(i+1)%roof.length];
  if(Math.abs(dx*(c[1]-a[1])-dy*(c[0]-a[0]))>1e-5||Math.abs(dx*(d[1]-a[1])-dy*(d[0]-a[0]))>1e-5)continue;
  const ts=[c,d].map(p=>((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length),lo=Math.max(0,Math.min(...ts)),hi=Math.min(1,Math.max(...ts));
  if(hi<=lo)continue;
  intervals=intervals.flatMap(([l,h])=>hi<=l||lo>=h?[[l,h]]:[[l,Math.max(l,lo)],[Math.min(h,hi),h]].filter(([x,y])=>y-x>1e-8));
 }
 return intervals.map(pair=>pair.map(t=>[a[0]+dx*t,a[1]+dy*t]));
}
