import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {GripHorizontal, RotateCcw, SlidersHorizontal, Shirt, X} from 'lucide-react';
import {avatarRendererFor,presentationConfig,gazeTarget,smoothGaze,AvatarPresentationController} from './avatar-presentation.mjs';
import {createLive2DView} from './live2d-view.mjs';
import {startAvatarGesture,moveAvatarGesture,finishAvatarGesture,playTouchReaction} from './avatar-touch-view.mjs';
import {sceneEntries} from './scene-catalog.mjs';
import SceneThumbnail from './SceneThumbnail.jsx';
import PetAvatar from './PetAvatar.jsx';
import SkinPicker from './SkinPicker.jsx';
import {getSkinStatus} from '../companion/skin-unlocks.mjs';
import {DockMotion,dockTarget,dragOffset,dragStretch,advanceDragStretch} from './dock-motion.mjs';
import {clampCharacterWidth} from './panel-layout.mjs';
import Select from './Select.jsx';
import RenderStylePicker from './RenderStylePicker.jsx';
import {prepareAvatarReturn} from './avatar-return.mjs';


const dragFocusMask=`data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" preserveAspectRatio="none"><rect width="1" height="1" rx=".06" ry=".025" fill="white"/></svg>')}`;
function DragFocusFilter({id,cutout}){
  return <filter id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
    <feGaussianBlur in="SourceGraphic" stdDeviation="8" edgeMode="duplicate" result="soft"/>
    <feImage ref={cutout} href={dragFocusMask} x="0" y="0" width="0" height="0" preserveAspectRatio="none" result="cutout"/>
    <feComposite in="soft" in2="cutout" operator="out" result="outside"/>
    <feComposite in="SourceGraphic" in2="cutout" operator="in" result="inside"/>
    <feMerge><feMergeNode in="outside"/><feMergeNode in="inside"/></feMerge>
  </filter>;
}

export default function CharacterPanel({side, width, onChange, onSettings, onInteractionSweep, usage, containerRef, avatarRectRef, presentation, onPresentationChange, importedScenes=[], reducedMotion=false, renderer=null, outfits=null, character={},models=[],relationship,usedDates,onModelChange,onSkinPreviewChange,activity='idle',expressionReply,touchFeedback,touchEnabled,onAvatarTouch,onBeretPenalty,audioPlayer,daylightHour=12,active=true,sceneStage=false,sceneWeather=null,sunlight=null}) {
  const modelHost=useRef(null),menuRef=useRef(null),[menuOpen,setMenuOpen]=useState(false),[runtime,setRuntime]=useState(null),[modelStatus,setModelStatus]=useState({phase:'idle'});
  const modelId=character.modelId||'',live2d=avatarRendererFor(presentation,character.id)==='live2d',hasAvatar=live2d||Boolean(modelId),selectedUnlocked=live2d||!modelId||getSkinStatus(models.find(item=>item.id===modelId),{relationship,usedDates}).unlocked, availableOutfits=outfits??models,activeRenderer=renderer||runtime;
  const panel = useRef(null), gesture = useRef(null), changeRef = useRef(onChange),snapFrom=useRef(null),snap=useRef(new DockMotion()),chatSnap=useRef(new DockMotion()),targetRef=useRef(side);
  const [dragging, setDragging] = useState(false), [target, setTarget] = useState(null);
  const jelly=useRef({lastX:0,lastTime:0,amount:0,state:{position:0,velocity:0}});
  const sceneCutout=useRef(null),chatCutout=useRef(null);
  changeRef.current = onChange;
  const display=presentationConfig(presentation),characterStyle=display.renderStyle,wallpaperActive=display.wallpaper.enabled&&display.wallpaper.items.length>0,gaze=useRef(gazeTarget(0,0,0,0,false)),gazeAim=useRef(gaze.current),adapter=useRef(null);
  const [reload,setReload]=useState(0),[view,setView]=useState({zoom:1,yaw:0});const orbit=useRef(null),hatDrag=useRef(null),handoffViewRef=useRef(view);handoffViewRef.current=view;
  function changeView(patch){setView(current=>{const next={...current,...patch};next.yaw=((next.yaw+180)%360+360)%360-180;return runtime?.setView?.(next)||next})}
  useEffect(()=>{runtime?.setView?.(view)},[runtime,modelId]);
  useEffect(()=>{if(!hasAvatar||!active||!activeRenderer||typeof window.desktop?.onAvatarHandoff!=='function')return;let current=null,frame=0;
    // The desktop-sized canvas is only needed during the crossfade. Once the
    // main window owns the model it must return to the actual character panel,
    // including when the desktop window could not be geometrically aligned.
    const finish=sequence=>{if(!current||current.sequence!==sequence)return;current.committed=true;release();};
    const off=window.desktop.onAvatarHandoff(message=>{if(message?.phase==='layout'){if(current?.committed&&Number.isSafeInteger(message.sequence)&&message.sequence>current.sequence)release();return;}if(message?.phase==='finish'){finish(message.sequence);return;}if(message?.phase==='cancel'){if(current?.sequence===message.sequence)release(true);return;}if(message?.phase!=='prepare'||!Number.isInteger(message.sequence))return;if(current&&!current.committed)release(true);const prior=current;current=null;const host=modelHost.current,restore=prepareAvatarReturn(host,message.rect);if(!restore){current=prior;return;}current={sequence:message.sequence,restore,previousView:handoffViewRef.current,previousCommitted:prior};const next={zoom:message.view?.zoom,yaw:message.view?.yaw};activeRenderer.setView?.(next);setView(next);activeRenderer.resize?.();frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{if(current?.sequence===message.sequence)window.desktop.avatarHandoffReady?.(message.sequence).catch(()=>{});});});});
    const release=(rollback=false)=>{cancelAnimationFrame(frame);if(current){const record=current,previous=record.committed?null:record.previousView;record.restore();current=rollback?record.previousCommitted:null;if(!rollback){let prior=record.previousCommitted;while(prior){prior.restore();prior=prior.previousCommitted;}}activeRenderer.resize?.();if(previous){handoffViewRef.current=previous;activeRenderer.setView?.(previous);setView(previous);}}};
    const resize=()=>{if(current?.committed)release();};window.addEventListener('resize',resize);
    return()=>{off?.();window.removeEventListener('resize',resize);release();};
  },[hasAvatar,activeRenderer,reducedMotion,active,side,width,sceneStage]);
  useEffect(()=>{const host=modelHost.current;if(!host)return;const wheel=event=>{if(event.ctrlKey)return;event.preventDefault();setView(current=>{const next={...current,zoom:Math.max(1,Math.min(2.2,current.zoom-event.deltaY*.0015))};return runtime?.setView?.(next)||next})};host.addEventListener('wheel',wheel,{passive:false});return()=>host.removeEventListener('wheel',wheel)},[runtime]);
 useLayoutEffect(()=>{if(!avatarRectRef)return;const read=()=>{const host=modelHost.current,rect=host?.getBoundingClientRect();return active&&hasAvatar&&host&&!host.dataset.avatarHandoff&&rect?.width>0&&rect?.height>0?{x:rect.left,y:rect.top,width:rect.width,height:rect.height,view:handoffViewRef.current,layoutProtocol:true}:null;};avatarRectRef.current=read;return()=>{if(avatarRectRef.current===read)avatarRectRef.current=null;};},[avatarRectRef,hasAvatar,active]);
 useEffect(()=>{const host=modelHost.current;if(!host||!hasAvatar||!active||typeof window.desktop?.reportAvatarRect!=='function')return;let frame=0,last='',pending=false,live=true;const report=()=>{const rect=host.getBoundingClientRect();if(!pending&&!host.dataset.avatarHandoff&&rect.width>0&&rect.height>0){const value={x:rect.left,y:rect.top,width:rect.width,height:rect.height,view:handoffViewRef.current,layoutProtocol:true};const signature=JSON.stringify(value);if(signature!==last){pending=true;Promise.resolve(window.desktop.reportAvatarRect(value)).then(()=>{if(live)last=signature;}).catch(()=>{}).finally(()=>{pending=false;});}}frame=requestAnimationFrame(report);};report();return()=>{live=false;cancelAnimationFrame(frame);};},[hasAvatar,active]);
  const [wardrobe,setWardrobe]=useState(false),[changing,setChanging]=useState(false),[outfitError,setOutfitError]=useState('');
  const wardrobeRef=useRef(null),wardrobeTrigger=useRef(null);
  useEffect(()=>{if(!active){end(null,true);setMenuOpen(false);setWardrobe(false);orbit.current=null;hatDrag.current=null;activeRenderer?.cancelBeret?.();activeRenderer?.setView?.({zoom:1,yaw:0});setView({zoom:1,yaw:0});snap.current.cancel();chatSnap.current.cancel();}},[active,activeRenderer]);
  useEffect(()=>{const cancel=()=>{orbit.current=null;hatDrag.current=null;activeRenderer?.cancelBeret?.();};window.addEventListener('blur',cancel);return()=>{window.removeEventListener('blur',cancel);cancel();};},[activeRenderer,modelId]);
  useEffect(()=>{if(!wardrobe)return;wardrobeRef.current?.querySelector('header button')?.focus({preventScroll:true});const close=event=>{if(event.type==='keydown'){if(event.key!=='Escape'||event.defaultPrevented)return;event.preventDefault();event.stopPropagation();setWardrobe(false);wardrobeTrigger.current?.focus();}else if(!wardrobeRef.current?.contains(event.target)&&!wardrobeTrigger.current?.contains(event.target)&&!event.target.closest?.('[role="listbox"]'))setWardrobe(false);};document.addEventListener('keydown',close);document.addEventListener('pointerdown',close);return()=>{document.removeEventListener('keydown',close);document.removeEventListener('pointerdown',close)}},[wardrobe]);
  useEffect(()=>{let cancelled=false,instance=null;if(!hasAvatar||renderer)return;
    const onStatus=value=>{if(!cancelled)setModelStatus(value);};
    const initialize=async()=>{onStatus({phase:'loading',message:live2d?'正在加载 Live2D 雪乃…':''});try{
      if(live2d)instance=await createLive2DView(modelHost.current,{audioPlayer,onStatus});
      else {const {GlbAvatarRenderer}=await import('./model-runtime.mjs');if(cancelled)return;instance=new GlbAvatarRenderer(modelHost.current,{renderEnvironment:false,catalog:models,api:window.desktop,reducedMotion,audioPlayer,onStatus,onBeretPenalty});}
      if(cancelled)instance?.dispose();else setRuntime(instance);
    }catch(error){onStatus({phase:'error',message:error.message});}};
    void initialize();
    return()=>{cancelled=true;instance?.dispose();setRuntime(null)}
  },[hasAvatar,live2d,renderer,reload]);
  useEffect(()=>{adapter.current=new AvatarPresentationController(activeRenderer);return()=>adapter.current?.dispose()},[activeRenderer]);
  useEffect(()=>{activeRenderer?.setVisible?.(active)},[activeRenderer,active]);
  useEffect(()=>{if(live2d){setChanging(false);return;}if(!activeRenderer||!modelId||activeRenderer.isLive2D)return;if(!selectedUnlocked){runtime?.clear();if(adapter.current)adapter.current.outfit=null;setChanging(false);setModelStatus({phase:'locked',message:getSkinStatus(models.find(item=>item.id===modelId),{relationship,usedDates}).reason});return;}if(runtime)runtime.catalog=models;let current=true;setChanging(true);setOutfitError('');adapter.current.changeOutfit(modelId,{reducedMotion}).catch(error=>{if(current&&error.name!=='AbortError'){setOutfitError(error.message);setModelStatus({phase:'error',message:error.message})}}).finally(()=>{if(current)setChanging(false)});return()=>{current=false;adapter.current?.active?.abort()}},[modelId,activeRenderer,reload,models,selectedUnlocked,live2d]);
  useEffect(()=>{if(runtime)runtime.catalog=models},[runtime,models]);
  const outfitKey=(Array.isArray(availableOutfits)?availableOutfits:[]).map(item=>item.id).join('|');
  useEffect(()=>{runtime?.setWardrobe?.(availableOutfits)},[runtime,outfitKey]);
  useEffect(()=>{runtime?.setActivity?.(activity)},[runtime,activity]);
  const lastReply=useRef(null);
  useEffect(()=>{if(active&&modelStatus.phase==='ready'&&expressionReply?.id&&expressionReply.id!==lastReply.current){lastReply.current=expressionReply.id;activeRenderer?.reactToReply?.(expressionReply.text,expressionReply.performance)}},[expressionReply,activeRenderer,active,modelStatus.phase]);
  useEffect(()=>{if(touchFeedback)playTouchReaction(activeRenderer,touchFeedback)},[touchFeedback]);
  useEffect(()=>{runtime?.setReducedMotion?.(reducedMotion)},[runtime,reducedMotion]);
  useEffect(()=>{if(!menuOpen)return;const close=event=>{
    if(event.type==='keydown'&&event.key!=='Escape')return;
    if(event.type==='pointerdown'){
      if(menuRef.current?.contains(event.target))return;
      // Select renders its listbox in a portal. Its option pointerdown is
      // inside this menu when the owning combobox controls that listbox.
      const popup=event.target?.closest?.('[role="listbox"]');
      if(popup?.id&&Array.from(menuRef.current?.querySelectorAll('[aria-controls]')||[]).some(control=>control.getAttribute('aria-controls')===popup.id))return;
    }
    setMenuOpen(false);
  };document.addEventListener('pointerdown',close);document.addEventListener('keydown',close);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',close)}},[menuOpen]);
  useEffect(()=>{activeRenderer?.setSceneStage?.(sceneStage);activeRenderer?.setSceneWeather?.(sceneWeather);activeRenderer?.setEnvironment?.({id:display.scene,timeOfDay:daylightHour,sunlight});activeRenderer?.setRenderStyle?.(characterStyle)},[display.scene,daylightHour,characterStyle,activeRenderer,sceneStage,sceneWeather,sunlight]);
  useEffect(()=>{if(!activeRenderer||!active)return;let frame,last=performance.now();function update(now){const target=display.gaze?gazeAim.current:gazeTarget(0,0,0,0,false);gaze.current=reducedMotion?target:smoothGaze(gaze.current,target,now-last);last=now;adapter.current?.setGaze(activeRenderer.isLive2D?target:gaze.current);frame=requestAnimationFrame(update)}frame=requestAnimationFrame(update);return()=>cancelAnimationFrame(frame)},[activeRenderer,display.gaze,reducedMotion,active]);
  function track(event){const rect=panel.current?.getBoundingClientRect();if(rect){gazeAim.current=gazeTarget(event.clientX-rect.left,event.clientY-rect.top,rect.width,rect.height,display.gaze);if(!reducedMotion&&rect.width&&rect.height){panel.current.style.setProperty('--glass-light-x',`${Math.max(0,Math.min(100,100*(event.clientX-rect.left)/rect.width))}%`);panel.current.style.setProperty('--glass-light-y',`${Math.max(0,Math.min(100,100*(event.clientY-rect.top)/rect.height))}%`);}}}
  function chooseRenderer(avatarRenderer){onPresentationChange?.({...presentation,...display,avatarRenderer});}
  function dress(id){if(live2d)chooseRenderer('3d');setWardrobe(false);setMenuOpen(false);onModelChange?.(id)}
  useEffect(()=>{
    const cancel=()=>end(null,true),hidden=()=>{if(document.hidden)cancel();},escape=event=>{if(event.key==='Escape'&&gesture.current){event.preventDefault();cancel();}};
    window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',hidden);document.addEventListener('keydown',escape);
    return()=>{const current=gesture.current;gesture.current=null;if(current?.owner?.hasPointerCapture?.(current.pointerId))current.owner.releasePointerCapture(current.pointerId);snap.current.cancel();chatSnap.current.cancel();window.removeEventListener('blur',cancel);document.removeEventListener('visibilitychange',hidden);document.removeEventListener('keydown',escape);};
  },[]);
  useEffect(()=>{
    const element=panel.current;
    if(!element||!dragging||reducedMotion)return;
    let frame,last=performance.now();
    const tick=now=>{
      const next=advanceDragStretch(jelly.current.state,now-jelly.current.lastTime<90?jelly.current.amount:0,now-last);
      jelly.current.state=next;last=now;
      element.style.setProperty('--drag-stretch-x',String(1+next.position));
      element.style.setProperty('--drag-stretch-y',String(1-next.position*.65));
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return()=>{cancelAnimationFrame(frame);element.style.removeProperty('--drag-stretch-x');element.style.removeProperty('--drag-stretch-y')};
  },[dragging,reducedMotion]);
  useLayoutEffect(()=>{
    const element=panel.current,main=containerRef.current;
    if(!element||!main||!dragging)return;
    const app=element.closest('.app'),sceneLayer=app?.querySelector(':scope > .scene-ui-backdrop'),chat=main.querySelector(':scope > .chat');
    if(!app)return;
    let frame,last='';
    const place=(layer,cutout,rect)=>{
      if(!layer||!cutout)return;
      const bounds=layer.getBoundingClientRect();
      for(const [key,value] of [['x',rect.left-bounds.left],['y',rect.top-bounds.top],['width',rect.width],['height',rect.height]]){
        const next=String(Math.round(value));if(cutout.getAttribute(key)!==next)cutout.setAttribute(key,next);
      }
    };
    const updateHole=()=>{
      const rect=element.getBoundingClientRect();
      const key=[rect.left,rect.top,rect.width,rect.height,main.clientWidth,main.clientHeight].map(Math.round).join();
      if(key!==last){last=key;place(sceneLayer,sceneCutout.current,rect);place(chat,chatCutout.current,rect);}
      frame=requestAnimationFrame(updateHole);
    };
    updateHole();
    app.classList.add('is-character-dragging');
    return()=>{cancelAnimationFrame(frame);app.classList.remove('is-character-dragging');};
  },[dragging,containerRef]);
  useLayoutEffect(()=>{
    if(reducedMotion||!active){snap.current.cancel();chatSnap.current.cancel();}
    if(!active){snapFrom.current=null;return;}
    if(!dragging&&snapFrom.current){
      const from=snapFrom.current;snapFrom.current=null;
      // The grid commits to its final columns once. FLIP both live regions in
      // the same layout effect so chat text cannot jump ahead of the person.
      snap.current.settle(panel.current,from.panel,reducedMotion);
      chatSnap.current.settle(from.chat,from.chatRect,reducedMotion,{rebound:false});
    }
  },[side,dragging,width,reducedMotion,active]);
  function start(event, kind) {
    if (event.button !== 0 || event.isPrimary===false || gesture.current || !active || !panel.current || !containerRef.current) return;
    // Portal events also bubble through the React drag handle even though the
    // option is mounted under body; selecting an option must not start a drag.
    if (kind === 'move' && event.target.closest('button,input,label,select,.character-scene-menu,[role="listbox"]')) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rebase=kind==='move'?snap.current.rebase(panel.current):0,rect=panel.current.getBoundingClientRect();
    gesture.current = {kind, owner:event.currentTarget, pointerId:event.pointerId, startX:event.clientX-rebase, lastX:event.clientX, left:rect.left, top:rect.top, height:rect.height, width:rect.width || width, side, lastOffset:rebase, swept:false};
    if(kind === 'move') { setMenuOpen(false);setWardrobe(false);jelly.current={lastX:event.clientX,lastTime:performance.now(),amount:0,state:{position:0,velocity:0}};panel.current.style.setProperty('--drag-offset-x',`${rebase}px`);setDragging(true);targetRef.current=side; setTarget(side); }
  }
  function move(event) {
    const current = gesture.current, main = containerRef.current;
    if(!current || current.pointerId !== event.pointerId || !main) return;
    const rect = main.getBoundingClientRect(), style = getComputedStyle(main);
    const paddingLeft=parseFloat(style.paddingLeft)||0,paddingRight=parseFloat(style.paddingRight)||0;
    const available = main.clientWidth - paddingLeft - paddingRight;
    current.lastX=event.clientX;
    const gap = parseFloat(style.columnGap) || 18;
    if(current.kind === 'resize') {
      const delta = (event.clientX - current.startX) * (current.side === 'right' ? -1 : 1);
      changeRef.current({width:clampCharacterWidth(current.width + delta, available, gap)});
    } else {
      const now=performance.now(),j=jelly.current;
      j.amount=dragStretch(event.clientX-j.lastX,now-j.lastTime);j.lastX=event.clientX;j.lastTime=now;
      // Paint the offset directly during pointer movement: no React/WebGL
      // rerender on every pixel, and no half-workspace clamp stopping the drag.
      const offset=dragOffset(event.clientX,current,{left:rect.left+paddingLeft,right:rect.left+rect.width-paddingRight});
      panel.current.style.setProperty('--drag-offset-x',`${offset}px`);
      // Cover the entire path even when the browser coalesces pointer events.
      if(!current.swept&&offset!==current.lastOffset){
        const left=current.left+Math.min(current.lastOffset,offset),right=current.left+Math.max(current.lastOffset,offset)+current.width;
        current.swept=onInteractionSweep?.({left,right,top:current.top,bottom:current.top+current.height})===true;
      }
      current.lastOffset=offset;
      const next=dockTarget(event.clientX,rect.left,rect.width,targetRef.current);
      if(next!==targetRef.current){targetRef.current=next;setTarget(next);}
    }
  }
  function end(event, cancel = false) {
    const current = gesture.current;
    if(!current || event&&current.pointerId !== event.pointerId) return;
    if(current.kind==='move'){
      const chat=containerRef.current?.querySelector('.chat');
      snapFrom.current={panel:panel.current?.getBoundingClientRect(),chat,chatRect:chat?.getBoundingClientRect()};
    }
    // Clear before releasing capture: lostpointercapture must not finish twice.
    gesture.current = null;
    if(current.kind === 'move' && !cancel && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      changeRef.current({side:dockTarget(event?.clientX??current.lastX,rect.left,rect.width,targetRef.current)});
    }
    setDragging(false);setTarget(null);
    if(current.owner.hasPointerCapture?.(current.pointerId))current.owner.releasePointerCapture(current.pointerId);
  }
  const handlers = {onPointerMove:move,onPointerUp:event=>end(event),onPointerCancel:event=>end(event,true),onLostPointerCapture:event=>{if(gesture.current)end(event,true);}};
  function stopModelPointer(event,cancel=false){
    if(hatDrag.current?.id===event.pointerId){
      hatDrag.current=null;
      if(cancel)activeRenderer?.cancelBeret?.();else activeRenderer?.releaseBeret?.(event.pointerId);
    }
    if(orbit.current?.id===event.pointerId){
      const gesture=orbit.current;orbit.current=null;
      if(!cancel&&active){
        if(!live2d&&moveAvatarGesture(event,gesture))changeView({yaw:(gesture.yaw+(event.clientX-gesture.x)*.4)%360});
        if(touchEnabled&&!changing){const touch=finishAvatarGesture(event,gesture,activeRenderer);if(touch)onAvatarTouch?.(touch);}
      }
    }
  }
  return <>
    <svg aria-hidden="true" width="0" height="0" className="glass-filter-definitions"><defs><DragFocusFilter id="yukino-drag-focus-scene" cutout={sceneCutout}/><DragFocusFilter id="yukino-drag-focus-chat" cutout={chatCutout}/></defs></svg>
    <section ref={panel} className={'avatar-stage character-panel '+(dragging?'is-dragging ':'')+(width<220?'compact-character ':'')+(display.sceneEnabled&&display.spread?'is-spread ':'')+(display.sceneEnabled&&!display.spread&&!wallpaperActive?'has-local-scene':'')} data-side={side} style={{...(dragging?{transform:reducedMotion?'translate3d(var(--drag-offset-x, 0px),0,0)':'translate3d(var(--drag-offset-x, 0px),0,0) scale(var(--drag-stretch-x, 1), var(--drag-stretch-y, 1))'}:{})}} onPointerMove={track} onPointerLeave={()=>{gazeAim.current=gazeTarget(0,0,0,0,false)}} aria-label="人物区域">
      <div className="stage-top character-drag-handle" onPointerDown={event=>start(event,'move')} {...handlers} title="拖动到左侧或右侧停靠">
        <span className="character-grip" aria-label="拖动人物面板"><GripHorizontal size={16}/></span><button ref={wardrobeTrigger} type="button" className="icon wardrobe-toggle" aria-label="打开服装面板" title="服装与模型" aria-expanded={wardrobe} onClick={()=>{setMenuOpen(false);setWardrobe(old=>!old)}}><Shirt size={16}/></button><button type="button" className="icon" aria-label="恢复全身正面" title="恢复全身正面" disabled={changing} onClick={()=>{if(live2d)activeRenderer?.reset?.();changeView({zoom:1,yaw:0});}}><RotateCcw size={15}/></button>
        <div className="character-menu-anchor" ref={menuRef}><button type="button" className="icon" aria-label="人物场景选项" title="人物场景选项" aria-expanded={menuOpen} onClick={()=>{setWardrobe(false);setMenuOpen(value=>!value)}}><SlidersHorizontal size={16}/></button>{menuOpen&&<div className="character-scene-menu"><strong>人物场景</strong>{character.id==='yukino'&&<label><span>雪乃形象</span><Select aria-label="雪乃形象" value={live2d?'live2d':'3d'} onChange={event=>chooseRenderer(event.target.value)}><option value="3d">3D形象</option><option value="live2d">2D形象</option></Select></label>}<div className="scene-picker" role="group" aria-label="选择场景">{sceneEntries(importedScenes).map(([id,scene])=>{const selected=display.scene===id&&!wallpaperActive;return <button type="button" key={id} data-scene={id} className={'scene-choice'+(selected?' selected':'')} aria-label={scene.label} aria-pressed={selected} title={scene.description} onClick={()=>onPresentationChange?.({...presentation,...display,scene:id,sceneEnabled:true,wallpaper:{...display.wallpaper,enabled:false}})}><span className="scene-choice-swatch" aria-hidden="true"><SceneThumbnail scene={scene}/></span><span className="scene-choice-name">{scene.label}</span></button>})}</div><p className="hint">{daylightHour?.kind==='solar'?'按位置日光（离线）':'本地时间模拟日光'}</p><div className="render-style-field"><span>渲染风格</span><RenderStylePicker compact value={display.renderStyle} onChange={renderStyle=>onPresentationChange?.({...presentation,...display,renderStyle})}/></div><label><span>打开三维场景</span><input className="scene-switch" type="checkbox" role="switch" checked={display.sceneEnabled} onChange={event=>onPresentationChange?.({...presentation,...display,sceneEnabled:event.target.checked,wallpaper:{...display.wallpaper,enabled:false}})}/></label><label className={!display.sceneEnabled?"switch-disabled":undefined}><span>扩展到整个窗口</span><input className="scene-switch" type="checkbox" role="switch" disabled={!display.sceneEnabled} checked={display.spread} onChange={event=>onPresentationChange?.({...presentation,...display,spread:event.target.checked})}/></label><label><span>吉卜力水粉场景</span><input className="scene-switch" type="checkbox" role="switch" aria-label="吉卜力水粉场景渲染" checked={display.sceneToon===true} onChange={event=>onPresentationChange?.({...presentation,...display,sceneToon:event.target.checked})}/></label><label><span>环境跟随时间</span><input className="scene-switch" type="checkbox" role="switch" aria-label="环境跟随时间变化" checked={display.followTime!==false} onChange={event=>onPresentationChange?.({...presentation,...display,followTime:event.target.checked})}/></label><label><span>头部跟随</span><input className="scene-switch" type="checkbox" role="switch" checked={display.gaze} onChange={event=>onPresentationChange?.({...presentation,...display,gaze:event.target.checked})}/></label><button className="text-link" onClick={()=>{setMenuOpen(false);onSettings()}}>更多形象设置</button></div>}</div>
      </div>
      {dragging&&<div className={"character-dock-cue "+target} role="status">{target==='left'?'← 松开后停靠左侧':'松开后停靠右侧 →'}</div>}
      {wardrobe&&<aside ref={wardrobeRef} className="wardrobe-panel" aria-label="服装"><header><strong>服装</strong><button type="button" className="icon" aria-label="关闭服装面板" onClick={()=>{setWardrobe(false);wardrobeTrigger.current?.focus()}}><X size={18}/></button></header><div className="wardrobe-body"><SkinPicker models={availableOutfits} relationship={relationship} usedDates={usedDates} selectedId={modelId} onSelect={dress} onSkinPreviewChange={onSkinPreviewChange} busy={changing} compact/>{outfitError&&<p role="alert">{outfitError}</p>}</div></aside>}
      <div className={'character-model-host '+(changing?'is-preparing':'')} ref={modelHost} hidden={!hasAvatar} tabIndex={0} role="group" aria-label={live2d?"Live2D 雪乃预览":"人物预览：拖动旋转，滚轮缩放，Home 复位"} onKeyDown={event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(event.key))return;event.preventDefault();if(event.key==='Home')changeView({zoom:1,yaw:0});else changeView({zoom:Math.max(1,Math.min(2.2,view.zoom+(event.key==='ArrowUp'?.1:event.key==='ArrowDown'?-.1:0))),yaw:view.yaw+(event.key==='ArrowLeft'?-15:event.key==='ArrowRight'?15:0)});}} onPointerDown={event=>{if(live2d&&!activeRenderer?.hitTest?.(event.clientX,event.clientY)){event.preventDefault();return}if(event.button!==0||event.isPrimary===false||!active||changing||hatDrag.current||orbit.current)return;event.currentTarget.setPointerCapture(event.pointerId);if(activeRenderer?.grabBeret?.(event.pointerId,event.clientX,event.clientY)){hatDrag.current={id:event.pointerId,x:event.clientX,y:event.clientY};return;}orbit.current=startAvatarGesture(event,activeRenderer,touchEnabled&&character.id==='yukino',view.yaw);}} onPointerMove={event=>{const hat=hatDrag.current;if(hat?.id===event.pointerId){activeRenderer?.moveBeret?.(event.pointerId,event.clientX,event.clientY);return;}const active=orbit.current;if(active?.id===event.pointerId&&moveAvatarGesture(event,active)&&!live2d)changeView({yaw:(active.yaw+(event.clientX-active.x)*.4)%360})}} onPointerUp={event=>stopModelPointer(event)} onPointerCancel={event=>stopModelPointer(event,true)} onLostPointerCapture={event=>stopModelPointer(event,true)}/>
      {(!hasAvatar||!selectedUnlocked||!live2d&&modelStatus.phase==='error'&&!runtime?.entry)&&<div className="character-fallback"><PetAvatar reducedMotion={reducedMotion}/><strong>{character.name||'雪之下雪乃'}</strong><button className="secondary" onClick={()=>setWardrobe(true)}>选择 3D 模型</button></div>}
      {hasAvatar&&(changing||['error','loading','walking'].includes(modelStatus.phase))&&<div className={'model-status '+modelStatus.phase} role="status">{modelStatus.phase==='walking'||modelStatus.phase==='turntable'?modelStatus.message:modelStatus.phase==='loading'&&modelStatus.message?modelStatus.message:changing?'正在加载人物模型…':modelStatus.message||'正在初始化 3D 渲染器'}{modelStatus.phase==='error'&&!live2d&&window.desktop?.characterModelImport&&<button className="text-link" onClick={async()=>{try{if(await window.desktop.characterModelImport(modelId))setReload(value=>value+1)}catch(error){setOutfitError(error.message)}}}>导入此版本 GLB</button>}{modelStatus.phase==='error'&&<button className="text-link" onClick={()=>live2d?chooseRenderer('3d'):onModelChange?.('')}>{live2d?'切回 3D 服装':'改用 Q 版形象'}</button>}</div>}
      <div className={'character-resizer '+side} role="separator" tabIndex={0} aria-label="调整人物区域宽度" aria-orientation="vertical" aria-valuemin={168} aria-valuemax={460} aria-valuenow={Math.round(width)} title="拖动调整宽度；方向键微调" onPointerDown={event=>start(event,'resize')} {...handlers} onKeyDown={event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const amount=(event.key==='ArrowRight'?1:-1)*(side==='right'?-1:1);onChange({width:event.key==='Home'?168:event.key==='End'?460:width+amount*(event.shiftKey?40:12)})}}><i/></div>
    </section>
  </>;
}
