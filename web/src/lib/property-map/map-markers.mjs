import { directoryShops } from './site-data.mjs';

/** Shared numbered markers, with collision handling in the rendered map space. */
export function renderMarkers(shops,width,height,anchorFor,roofFor=null,desktopRadius=9,anchored=false) {
  const listed=directoryShops(shops);
  const anchors=anchored?listed.map(anchorFor):[];
  const separation=anchored?Math.min(Infinity,...anchors.flatMap((a,i)=>anchors.slice(i+1).map(b=>Math.hypot(a[0]-b[0],a[1]-b[1])))):Infinity;
  const preferredRadius=anchored?Math.min(Math.max(5.4,desktopRadius*(width-44)/756),(separation-1)/2):(width<520?7:desktopRadius);
  const fontSize=preferredRadius+1;
  const anchoredFontScale=1.5-0.35*Math.max(0,Math.min(1,(width-520)/380));
  let svg='';
  const placed=[];
  const markers=[];
  for (const [index,shop] of listed.entries()) {
    const anchor=anchored?anchors[index]:anchorFor(shop);
    let radius=preferredRadius;
    // Preserve each original anchor unless its marker overlaps or leaves the map.
    let q;
    if(anchored) q=anchor;
    else if(roofFor){
      const fitted=fitRoofMarker(roofFor(shop),anchor,radius);
      q=fitted.point;
      radius=fitted.radius;
    }else q=placeMarker(anchor,radius,placed,width,height);
    placed.push(q);
    const number = shop.number ?? index + 1;
    markers.push({ id:shop.id, number, x:q[0], y:q[1], radius });
    if (!roofFor&&Math.hypot(q[0]-anchor[0],q[1]-anchor[1])>1) svg+=`<line x1="${anchor[0]}" y1="${anchor[1]}" x2="${q[0]}" y2="${q[1]}" stroke="var(--gh-edge)" stroke-width=".7" pointer-events="none" aria-hidden="true"/>`;
    const badge=anchored?'':`<circle r="${radius}"/>`;
    svg+=`<g data-shop="${shop.id}" data-marker="${shop.id}" class="gh-marker" aria-hidden="true" transform="translate(${q[0]} ${q[1]})" style="--marker-stroke:${anchored?radius/6:1.5}px">${badge}<text text-anchor="middle" dominant-baseline="central" font-family="Arial,sans-serif" font-size="${anchored?radius*anchoredFontScale:roofFor?Math.min(fontSize,radius*1.1):fontSize}" font-weight="${anchored?700:600}">${number}</text></g>`;
  }
  return {svg,markers};
}

function placeMarker(anchor,radius,placed,width,height) {
  const clear=p=>p[0]>=radius+1&&p[0]<=width-radius-1&&p[1]>=radius+1&&p[1]<=height-radius-1&&placed.every(other=>Math.hypot(p[0]-other[0],p[1]-other[1])>=radius*2+7);
  if (clear(anchor)) return anchor;
  for(let distance=2;distance<Math.max(width,height);distance+=2) for(let step=0;step<24;step++) {
    const angle=Math.PI/2+step*Math.PI/12,p=[anchor[0]+Math.cos(angle)*distance,anchor[1]+Math.sin(angle)*distance];
    if(clear(p)) return p;
  }
  throw new RangeError('Not enough room to place map markers');
}

/** Signed distance to the roof boundary, including concave footprints. */
export function roofClearance(point,roof) {
  let inside=false,distance=Infinity;
  for(let i=0,j=roof.length-1;i<roof.length;j=i++){
    const a=roof[j],b=roof[i],dx=b[0]-a[0],dy=b[1]-a[1];
    const length=dx*dx+dy*dy;
    const t=length?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/length)):0;
    distance=Math.min(distance,Math.hypot(point[0]-a[0]-t*dx,point[1]-a[1]-t*dy));
    if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside?distance:-distance;
}

function fitRoofMarker(roof,anchor,preferredRadius){
  const inset=1.5;
  let point=anchor,clearance=roofClearance(point,roof);
  // Most shops are rectangles: their existing centers already maximize clearance.
  // Search only irregular roofs whose centroid cannot hold the preferred badge.
  if(clearance<preferredRadius+inset&&roof.length!==4){
    const xs=roof.map(p=>p[0]),ys=roof.map(p=>p[1]);
    const minX=Math.min(...xs),minY=Math.min(...ys);
    const dx=(Math.max(...xs)-minX)/40,dy=(Math.max(...ys)-minY)/40;
    for(let x=0;x<=40;x++)for(let y=0;y<=40;y++){
      const candidate=[minX+x*dx,minY+y*dy],room=roofClearance(candidate,roof);
      if(room>clearance){point=candidate;clearance=room;}
    }
  }
  return {point,radius:Math.min(preferredRadius,Math.max(clearance*.6,clearance-inset))};
}
