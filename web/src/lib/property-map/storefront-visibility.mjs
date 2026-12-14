/** A storefront belongs to its nearest footprint edge, whose outward normal
 * must face the camera. This keeps hidden fronts from painting over roofs. */
export function isStorefrontVisible(shop,matrix,camera=null){
  if(!shop.storefront)return false;
  const midpoint=shop.storefront[0].map((v,i)=>(v+shop.storefront[1][i])/2);
  let nearest=null,distance=Infinity;
  for(let i=0;i<shop.footprint.length;i++){
    const a=shop.footprint[i],b=shop.footprint[(i+1)%shop.footprint.length];
    const dx=b[0]-a[0],dy=b[1]-a[1],lengthSquared=dx*dx+dy*dy;
    if(!lengthSquared)continue;
    const t=Math.max(0,Math.min(1,((midpoint[0]-a[0])*dx+(midpoint[1]-a[1])*dy)/lengthSquared));
    const d=Math.hypot(midpoint[0]-a[0]-t*dx,midpoint[1]-a[1]-t*dy);
    if(d<distance){distance=d;nearest=[dx,dy];}
  }
  return nearest!==null&&(camera?nearest[1]*(camera[0]-midpoint[0])-nearest[0]*(camera[1]-midpoint[1]):-nearest[1]*matrix[1]-nearest[0]*matrix[0])>0;
}
