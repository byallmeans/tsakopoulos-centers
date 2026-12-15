import { exposedWallSegments } from './wall-edges.mjs';
import { drawStorefront } from './building-style.mjs';
import { renderMarkers } from './map-markers.mjs';
import { isStorefrontVisible } from './storefront-visibility.mjs';
import { escapeHtml } from './site-data.mjs';

/** Render a vector site plan without changing its authored projection or layout. */
export function renderSchematicMap(map,width) {
  if(width<=2*map.layout.padding)throw new RangeError('Map is narrower than its padding');
  const layout=map.layout,{origin,matrix,heightScale}=map.projection;
  const shopsById=new Map(map.shops.map(shop=>[shop.id,shop]));
  const groups=new Map();
  const centers=layout.buildingGroups.map((ids,index)=>{
    const points=ids.flatMap(id=>{groups.set(id,index);return shopsById.get(id).footprint;});
    return [(Math.min(...points.map(p=>p[0]))+Math.max(...points.map(p=>p[0])))/2,
      (Math.min(...points.map(p=>p[1]))+Math.max(...points.map(p=>p[1])))/2];
  });
  const schematic=(x,y,group=null)=>{
    if(group===null)return [layout.center[0]+(x-layout.center[0])*layout.compression,layout.center[1]+(y-layout.center[1])*layout.compression];
    // Linked groups move together so compression cannot shrink their gap.
    const anchors=layout.compressionAnchors?.[group]??[group,group];
    const center=[centers[anchors[0]][0],centers[anchors[1]][1]];
    const offset=layout.groupOffsets?.[group]??[0,0];
    return [x+(layout.center[0]-center[0])*(1-layout.compression)+offset[0],y+(layout.center[1]-center[1])*(1-layout.compression)+offset[1]];
  };
  const perspective=map.projection.perspective;
  const camera=perspective?[perspective.center[0],perspective.center[1]+perspective.distance]:null;
  const project=(x,y,z=0)=>{
    if(perspective){
      const u=x-perspective.center[0],v=y-perspective.center[1];
      const factor=perspective.distance/(perspective.distance-v-z*matrix[3]/heightScale);
      return [u*factor,(matrix[3]*v-heightScale*z)*factor];
    }
    const u=x-origin[0],v=y-origin[1];
    return [matrix[0]*u+matrix[1]*v,matrix[2]*u+matrix[3]*v-heightScale*z];
  };
  const corners=[];
  if(layout.fitToFeatures){
    for(const feature of map.ground)for(const [x,y] of feature.points??[])corners.push(project(...schematic(x,y)));
  }else{
    for(const x of [layout.bounds[0],layout.bounds[2]])for(const y of [layout.bounds[1],layout.bounds[3]])for(const z of [0,layout.boundsHeight])corners.push(project(...schematic(x,y),z));
  }
  for(const shop of map.shops)for(const [x,y]of shop.footprint)for(const z of [0,shop.height])corners.push(project(...schematic(x,y,groups.get(shop.id)),z));
  const minX=Math.min(...corners.map(p=>p[0])),maxX=Math.max(...corners.map(p=>p[0]));
  const minY=Math.min(...corners.map(p=>p[1])),maxY=Math.max(...corners.map(p=>p[1]));
  const scale=(width-2*layout.padding)/(maxX-minX),height=(maxY-minY)*scale+2*layout.padding;
  let group=null;
  const position=(x,y,z=0)=>{
    const p=project(...schematic(x,y,group),z);
    return [layout.padding+(p[0]-minX)*scale,layout.padding+(p[1]-minY)*scale];
  };
  const points=shape=>shape.map(p=>position(...p).map(n=>n.toFixed(2)).join(',')).join(' ');
  let svg='';
  const polygon=(shape,fill,extra='')=>{svg+=`<polygon points="${points(shape)}" fill="${fill}" ${extra}/>`;};
  const line=(shape,stroke,lineWidth,extra='')=>{svg+=`<polyline points="${points(shape)}" fill="none" stroke="${stroke}" stroke-width="${lineWidth}" ${extra}/>`;};
  for(const feature of map.ground){
    let extra='';
    for(const key of ['opacity','stroke-linecap','stroke-linejoin'])if(feature[key]!==undefined)extra+=` ${key}="${feature[key]}"`;
    if(feature.type==='polygon')polygon(feature.points,feature.fill,extra);
    else if(feature.type==='polyline')line(feature.points,feature.stroke,feature.scaledWidth?Math.max(feature.scaledWidth.min,feature.scaledWidth.factor*scale):feature.strokeWidth,extra);
    else if(width>=feature.minWidth){
      const q=position(...feature.position);
      svg+=`<text x="${q[0]}" y="${q[1]}" text-anchor="middle" fill="var(--gh-ink)" font-family="Arial,sans-serif" font-size="${feature.size}">${escapeHtml(feature.text)}</text>`;
    }
  }
  let walls='',roofs='',highlights='';
  // Equal-height roofs share one plane and must cover all wall faces below it.
  const roofLayering=map.markerPlacement==='roof'&&new Set(map.shops.filter(s=>s.height>0).map(s=>s.height)).size===1;
  // A stepped anchor's front edge must cover the recessed neighboring storefront.
  const depth=shop=>map.wallDepthOrder==='front-edge'
    ?Math.max(...shop.footprint.map(([x,y])=>-matrix[1]*(x-origin[0])+matrix[0]*(y-origin[1])))
    :shop.footprint.reduce((sum,[x,y])=>sum-matrix[1]*(x-origin[0])+matrix[0]*(y-origin[1]),0)/shop.footprint.length;
  for(const shop of [...map.shops].sort((a,b)=>depth(a)-depth(b))){
    group=groups.get(shop.id);
    const shape=shop.footprint,z=shop.height;
    svg+=`<g data-shop="${shop.id}" class="shop-building">`;
    for(let j=0;j<shape.length;j++){
      const a=shape[j],b=shape[(j+1)%shape.length];
      const middle=schematic((a[0]+b[0])/2,(a[1]+b[1])/2,group);
      const visible=camera?(b[1]-a[1])*(camera[0]-middle[0])-(b[0]-a[0])*(camera[1]-middle[1])>0:matrix[1]>0?-(b[1]-a[1])*matrix[1]-(b[0]-a[0])*matrix[0]>0:b[0]<a[0]||b[1]>a[1];
      if(visible){
        const neighbors=camera?map.shops.filter(other=>other.id!==shop.id&&other.height===z&&groups.get(other.id)===group).map(other=>other.footprint):[];
        for(const [start,end] of exposedWallSegments(a,b,neighbors)){
          const face=[[...start,0],[...end,0],[...end,z],[...start,z]];
          polygon(face,b[0]<a[0]?'var(--gh-wall-light)':'var(--gh-wall)');
        }
      }
    }
    const wallEnd=svg.length;
    polygon(shape.map(p=>[...p,z]),'var(--gh-roof)',`data-roof="${shop.id}" stroke="var(--gh-edge)" stroke-width=".65" stroke-linejoin="round" ${z===0?'stroke-dasharray="4 3"':''}`);
    highlights+=`<polygon data-highlight="${shop.id}" points="${points(shape.map(p=>[...p,z]))}" fill="none" stroke="var(--gh-edge)" stroke-width="2.5" stroke-linejoin="round" pointer-events="none" style="display:none"/>`;
    const roofEnd=svg.length;
    for(const storefront of [shop.storefront,...(shop.additionalStorefronts??[])]){
      const face={...shop,storefront};
      const visibleFace=camera?{...face,footprint:face.footprint.map(p=>schematic(...p,group)),storefront:storefront?.map(p=>schematic(...p,group))}:face;
      if(isStorefrontVisible(visibleFace,matrix,camera)){
        drawStorefront(face,polygon,line,{maxPanelWidth:map.buildingStyle==='sunrise'?null:28,outline:map.buildingStyle==='sunrise'});
        if(!shop.highlightFront){
          const [a,b]=storefront;
          highlights+=`<polyline data-highlight="${shop.id}" points="${points([[...a,0],[...a,z],[...b,z],[...b,0]])}" fill="none" stroke="var(--gh-edge)" stroke-width="2.5" stroke-linejoin="round" pointer-events="none" style="display:none"/>`;
        }
      }
    }
    if(shop.foregroundWallEdges?.length){
      polygon(shape.map(p=>[...p,z]),'var(--gh-roof)',`data-roof="${shop.id}" stroke="var(--gh-edge)" stroke-width=".65" stroke-linejoin="round"`);
      for(const i of shop.foregroundWallEdges){
        const a=shape[i],b=shape[(i+1)%shape.length];
        polygon([[...a,0],[...b,0],[...b,z],[...a,z]],b[0]<a[0]?'var(--gh-wall-light)':'var(--gh-wall)');
      }
    }
    if(shop.highlightFront){
      const [a,b]=shop.highlightFront;
      highlights+=`<polyline data-highlight="${shop.id}" points="${points([[...a,0],[...a,z],[...b,z],[...b,0]])}" fill="none" stroke="var(--gh-edge)" stroke-width="2.5" stroke-linejoin="round" pointer-events="none" style="display:none"/>`;
    }
    if(roofLayering){
      const start=svg.lastIndexOf('<g data-shop=');
      walls+=svg.slice(start,wallEnd)+svg.slice(roofEnd)+'</g>';
      roofs+=`<g data-shop="${shop.id}" class="shop-building">`+svg.slice(wallEnd,roofEnd)+'</g>';
      svg=svg.slice(0,start);
    }else svg+='</g>';
  }
  if(roofLayering)svg+=walls+roofs;
  svg+=highlights;
  group=null;
  for(const label of map.labels){
    if(width<label.minWidth)continue;
    const q=label.placement==='right-margin'?[width-layout.padding/2,height/2]:position(...label.position);
    if(label.mode==='rotate')svg+=`<text x="${q[0]}" y="${q[1]}" text-anchor="middle" fill="var(--gh-ink)" font-family="Arial,sans-serif" font-size="${label.size}" style="fill:var(--gh-mark)" transform="rotate(${label.angle} ${q[0]} ${q[1]})">${escapeHtml(label.text)}</text>`;
    else svg+=`<text transform="translate(${q[0]} ${q[1]}) rotate(${label.angle})" text-anchor="middle" font-family="Arial,sans-serif" font-size="${label.size}"${label.letterSpacing?` letter-spacing="${label.letterSpacing}"`:''} fill="var(--gh-mark)">${escapeHtml(label.text)}</text>`;
  }
  const numbered=map.showMarkers?renderMarkers(map.shops,width,height,shop=>{
    group=groups.get(shop.id);
    const center=shop.footprint.reduce((sum,p)=>[sum[0]+p[0],sum[1]+p[1]],[0,0]).map(v=>v/shop.footprint.length);
    return position(...center,shop.height);
  },map.markerPlacement==='roof'?shop=>{
    group=groups.get(shop.id);
    return shop.footprint.map(p=>position(...p,shop.height));
  }:null,map.desktopMarkerRadius,map.markerPlacement==='anchored'):{svg:'',markers:[]};
  return {svg:svg+numbered.svg,width,height,markers:numbered.markers};
}
