/**
 * Pick the visible unit or building under a screen-space pointer.
 * Inspection, hover and explicit attacks share these visual bounds.
 */
export function findEntityAtScreenPoint({pointer,units=[],buildings=[],worldPoint,zoom=1}) {
  if (!Number.isFinite(pointer?.x)||!Number.isFinite(pointer?.y)||!Array.isArray(units)
    ||!Array.isArray(buildings)||typeof worldPoint!=="function"||!Number.isFinite(zoom)||zoom<=0) {
    throw new TypeError("A finite pointer, entity arrays, world projection and positive zoom are required.");
  }
  let nearest=null,nearestScore=Infinity;
  const consider=(entity,radiusX,offsetY,radiusY)=>{
    const anchor=worldPoint(entity.x,entity.y);
    if(!Number.isFinite(anchor?.x)||!Number.isFinite(anchor?.y))return;
    const dx=(pointer.x-anchor.x)/(radiusX*zoom);
    const dy=(pointer.y-(anchor.y+offsetY*zoom))/(radiusY*zoom);
    const score=Math.hypot(dx,dy);
    if(score<=1&&score<nearestScore){nearest=entity;nearestScore=score;}
  };
  for(const unit of units){
    if(!unit||!Number.isFinite(unit.hp)||unit.hp<=0||unit.lifeState==="Dead"||unit.lifeState==="Dying")continue;
    consider(unit,18,-22,29);
  }
  for(const building of buildings){
    if(!building||!Number.isFinite(building.hp)||building.hp<=0)continue;
    const size=building.type==="town-center"?48:building.type==="barracks"?39:30;
    const height=building.type==="town-center"?46:32;
    consider(building,size/2+9,-(height+6)/2,(height+30)/2);
  }
  return nearest;
}
