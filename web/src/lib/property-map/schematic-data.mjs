/** Validate the vector-only layout profile before any HTML/SVG is generated. */
export function validateSchematicMap(map) {
  const require=(condition,message)=>{if(!condition)throw new Error(`Invalid site data: ${message}`);};
  const vector=(v,length)=>Array.isArray(v)&&v.length===length&&v.every(Number.isFinite);
  const point=v=>vector(v,2);
  const polygon=v=>Array.isArray(v)&&v.length>=3&&v.every(point)&&Math.abs(v.reduce((area,p,i)=>{const q=v[(i+1)%v.length];return area+p[0]*q[1]-q[0]*p[1];},0))>0;
  const positive=n=>Number.isFinite(n)&&n>0;
  const nonnegative=n=>Number.isFinite(n)&&n>=0;
  const colors=new Set(['var(--gh-shadow)','var(--gh-ground)','var(--gh-road)','var(--gh-walk)','var(--gh-mark)','var(--gh-landscape)']);
  require(map.buildingStyle===undefined||map.buildingStyle==='sunrise','invalid building style');
  require(map.markerPlacement===undefined||['roof','anchored'].includes(map.markerPlacement),'invalid marker placement');
  require(map.showMarkers===undefined||typeof map.showMarkers==='boolean','invalid marker option');
  require(map.desktopMarkerRadius===undefined||positive(map.desktopMarkerRadius),'invalid desktop marker radius');
  require(typeof map.description==='string'&&map.description.trim(),'map description is required');
  require(positive(map.outlineWidth),'invalid outline width');
  const p=map.projection;
  require(p&&point(p.origin)&&vector(p.matrix,4)&&positive(p.heightScale),'invalid schematic projection');
  require(p.matrix[0]>0&&p.matrix[3]>0&&(p.matrix[1]*p.matrix[2]<0||(p.matrix[1]===0&&p.matrix[2]===0)),'unsupported schematic viewing direction');
  require(p.perspective===undefined||(point(p.perspective.center)&&Number.isFinite(p.perspective.distance)&&p.perspective.distance>=1000),'invalid perspective camera');
  const l=map.layout;
  require(l&&vector(l.bounds,4)&&l.bounds[0]<l.bounds[2]&&l.bounds[1]<l.bounds[3],'invalid schematic bounds');
  require(nonnegative(l.boundsHeight)&&positive(l.padding)&&point(l.center)&&positive(l.compression)&&l.compression<=1,'invalid schematic layout');
  require(l.fitToFeatures===undefined||typeof l.fitToFeatures==='boolean','invalid schematic framing option');
  require(Array.isArray(map.shops)&&map.shops.length>0,'shops are required');
  const ids=new Set();
  for(const shop of map.shops){
    require(typeof shop.id==='string'&&/^[a-z0-9-]+$/.test(shop.id)&&!ids.has(shop.id),'shop IDs must be unique stable strings');ids.add(shop.id);
    require(typeof shop.name==='string'&&shop.name.trim()&&typeof shop.suite==='string'&&typeof shop.listed==='boolean',`invalid shop text: ${shop.id}`);
    require(polygon(shop.footprint)&&nonnegative(shop.height),`invalid footprint or height: ${shop.id}`);
    require(shop.highlightFront===undefined||(Array.isArray(shop.highlightFront)&&shop.highlightFront.length===2&&shop.highlightFront.every(point)),`invalid highlight front: ${shop.id}`);
    require(shop.foregroundWallEdges===undefined||(Array.isArray(shop.foregroundWallEdges)&&shop.foregroundWallEdges.every(i=>Number.isInteger(i)&&i>=0&&i<shop.footprint.length)),`invalid foreground wall edges: ${shop.id}`);
    require(shop.storefront===null||(shop.height>16&&Array.isArray(shop.storefront)&&shop.storefront.length===2&&shop.storefront.every(point)&&Math.hypot(shop.storefront[0][0]-shop.storefront[1][0],shop.storefront[0][1]-shop.storefront[1][1])>0),`invalid storefront: ${shop.id}`);
  }
  for(const shop of map.shops){
    require(shop.additionalStorefronts===undefined||(shop.height>16&&Array.isArray(shop.additionalStorefronts)&&shop.additionalStorefronts.every(front=>Array.isArray(front)&&front.length===2&&front.every(point)&&Math.hypot(front[0][0]-front[1][0],front[0][1]-front[1][1])>0)),`invalid additional storefront: ${shop.id}`);
  }
  require(map.shops.some(s=>s.listed),'at least one listed shop is required');
  require(Array.isArray(l.buildingGroups)&&l.buildingGroups.every(g=>Array.isArray(g)&&g.length>0),'invalid building groups');
  require(l.groupOffsets===undefined||(Array.isArray(l.groupOffsets)&&l.groupOffsets.length===l.buildingGroups.length&&l.groupOffsets.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(Number.isFinite))),'invalid group offsets');
  require(l.compressionAnchors===undefined||(Array.isArray(l.compressionAnchors)&&l.compressionAnchors.length===l.buildingGroups.length&&l.compressionAnchors.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(index=>Number.isInteger(index)&&index>=0&&index<l.buildingGroups.length))),'invalid compression anchors');
  const members=l.buildingGroups.flat();
  require(members.length===ids.size&&new Set(members).size===ids.size&&members.every(id=>ids.has(id)),'building groups must cover every shop exactly once');
  require(Array.isArray(map.ground)&&map.ground.length>0,'ground features are required');
  for(const f of map.ground){
    require(f&&['polygon','polyline','text'].includes(f.type),'invalid ground feature');
    if(f.type==='text'){
      require(vector(f.position,3)&&typeof f.text==='string'&&positive(f.size)&&nonnegative(f.minWidth),'invalid ground label');
      continue;
    }
    require(f.type==='polygon'?polygon(f.points):Array.isArray(f.points)&&f.points.length>=2&&f.points.every(point),'invalid ground coordinates');
    require(colors.has(f.type==='polygon'?f.fill:f.stroke),'unsupported ground color');
    if(f.type==='polyline')require(positive(f.strokeWidth)&&(!f.scaledWidth||(positive(f.scaledWidth.min)&&positive(f.scaledWidth.factor))),'invalid ground line width');
    require(f.opacity===undefined||(typeof f.opacity==='string'&&/^(?:0?(?:\.\d+)|0|1(?:\.0+)?)$/.test(f.opacity)),'invalid opacity');
    require(f.shadow===undefined||typeof f.shadow==='boolean','invalid shadow flag');
    require(f.offset===undefined||point(f.offset),'invalid ground offset');
    require(f['stroke-linecap']===undefined||['butt','round','square'].includes(f['stroke-linecap']),'invalid line cap');
    require(f['stroke-linejoin']===undefined||['miter','round','bevel'].includes(f['stroke-linejoin']),'invalid line join');
  }
  require(Array.isArray(map.labels)&&map.labels.every(label=>(label.placement===undefined||label.placement==='right-margin')&&typeof label.text==='string'&&point(label.position)&&Number.isFinite(label.angle)&&positive(label.size)&&nonnegative(label.letterSpacing)&&nonnegative(label.minWidth)&&['rotate','translate'].includes(label.mode)),'invalid street labels');
  if(map.alternateView!==undefined){
    require(map.alternateView&&typeof map.alternateView==='object','invalid alternate view');
    const {alternateView,...base}=map;
    validateSchematicMap({...base,projection:{...p,matrix:alternateView.matrix},labels:alternateView.labels});
  }
  return map;
}
