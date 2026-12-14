/** Shared Sunrise building treatment, independent of each map's projection. */
export function drawStorefront(shop,polygon,line,{maxPanelWidth=null,outline=false}={}) {
  if(!shop.storefront)return;
  const [a,b]=shop.storefront,z=shop.height,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const at=(t,h)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,h];
  const panel=(low,high,fill)=>polygon([at(0,low),at(1,low),at(1,high),at(0,high)],fill);
  const glassTop=z-10;
  panel(1.5,glassTop,'var(--gh-window)');
  panel(z-9,z-1,'var(--gh-fascia,var(--gh-roof))');
  if(outline)line([at(0,0),at(1,0),at(1,z),at(0,z),at(0,0)],'var(--gh-edge)',.65,'stroke-linejoin="round"');
  const doorHalf=Math.min(.18,14/length);
  // Keep one centered doorway per storefront. Subdivide the windows on
  // either side independently so a wide anchor store has the same bay scale.
  if(maxPanelWidth!==null){
    const left=.5-doorHalf;
    const sideBays=Math.max(1,Math.ceil(left*length/maxPanelWidth));
    for(let i=0;i<sideBays;i++){
      const offset=left*i/sideBays;
      for(const t of [offset,1-offset])line([at(t,1.5),at(t,glassTop)],'var(--gh-glass-frame,var(--gh-wall-light))',.45,'stroke-linecap="butt"');
    }
  }
  for(const t of [.5-doorHalf,.5+doorHalf])line([at(t,1.5),at(t,glassTop)],'var(--gh-glass-frame,var(--gh-wall-light))',.45,'stroke-linecap="butt"');
}
