import UpdateNotice from './ui/UpdateNotice.jsx';
import {SpeechSnapshotRelay} from './speech/relay.mjs';
import CharacterSettings from './ui/CharacterSettings.jsx';
import CustomCharacterGuide from './ui/CustomCharacterGuide.jsx';
import {SCENES} from './ui/scene-catalog.mjs';
import ModelImportSettings from './ui/ModelImportSettings.jsx';
import {getSkinStatus,recordUsedDate,normalizeUsedDates,conversationSkin,migrateRecordedUsageDates} from './companion/skin-unlocks.mjs';
import VisionDialog from './ui/VisionDialog.jsx';
import modelCatalog from '../resources/character-models.json';
import officialLinks from '../resources/official-links.json';
import {DEFAULT_CHARACTER_ID,normalizeCharacters,characterFor,patchCharacterState,selectCharacter,selectCharacterConversation,createCharacter,rememberCharacterModel,characterWardrobe,updateCharacterDefaultScene} from './companion/characters.mjs';
import {advanceRelationship} from './companion/relationship.mjs';
import {recordExtractedMemories} from './companion/automatic-memory.mjs';
import RelationshipSettings from './ui/RelationshipSettings.jsx';
import CloudMemoryPanel from './ui/CloudMemoryPanel.jsx';
import AvatarPresentationSettings from './ui/AvatarPresentationSettings.jsx';
import SceneBackdrop from './ui/SceneBackdrop.jsx';
import SceneGallery from './ui/SceneGallery.jsx';
import SceneQuickMenu from './ui/SceneQuickMenu.jsx';
import {avatarRendererFor,presentationConfig} from './ui/avatar-presentation.mjs';
import {sceneViewConfig} from './ui/scene-view.mjs';
import GlassFilters from './ui/GlassFilters.jsx';
import {useReducedMotion} from './ui/use-reduced-motion.mjs';
import {useSceneClimate,SceneClimateContext} from './ui/use-scene-climate.mjs';
import ApiManagementSettings from './ui/ApiManagementSettings.jsx';
import {managementFrom,translationModeFromRoute,translationRouteFor} from './ui/api-management-ui.mjs';
import VoiceInputSettings from './speech/VoiceInputSettings.jsx';
import VoiceInputControl from './speech/VoiceInputControl.jsx';
import VoiceChatWizard from './speech/VoiceChatWizard.jsx';
import CapabilitySummary from './ui/CapabilitySummary.jsx';
import LocalModelSettings from './ui/LocalModelSettings.jsx';
import SetupWizard from './ui/SetupWizard.jsx';
import CharacterPanel from './ui/CharacterPanel.jsx';
import BlackboardOverlay from './ui/BlackboardOverlay.jsx';
import {sweepBoard} from './ui/blackboard-sweep.mjs';
import ContactsSidebar,{ContactAvatar} from './ui/ContactsSidebar.jsx';
import CharacterHandbook from './ui/CharacterHandbook.jsx';
import {clampCharacterWidth} from './ui/panel-layout.mjs';
import {friendlyError,voiceSetupNeeded} from './ui/errors.mjs';
import ColorPicker from './ui/ColorPicker.jsx';
import {BookOpen,Clapperboard,ImagePlus} from 'lucide-react';
import ConfirmDialog from './ui/ConfirmDialog.jsx';
import AccountGate from './ui/AccountGate.jsx';
import AccountCenter from './ui/AccountCenter.jsx';
import {accountStatus,nicknameInitial} from './ui/account-status.mjs';
import Select from './ui/Select.jsx';
import {createTouchInteraction} from './companion/touch-interaction.mjs';
import VoiceSettings,{voiceDefaults,phaseNames} from './speech/VoiceSettings.jsx';
import {StreamingSpeechSession as SpeechSession} from './speech/streaming-session.mjs';
import './speech/streaming.css';
import {AudioPlayer} from './speech/player.mjs';
import {VoiceConfigSync} from './speech/config-sync.mjs';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';import{createRoot}from'react-dom/client';import{PanelLeft,Plus,MessageCircle,Settings,Search,Snowflake,ArrowUp,ArrowUpRight,Minus,Square,X,SlidersHorizontal,UserRound,Users,AudioLines,Mic,Camera,Brain,Globe,Database,ChevronRight,Check,Trash2,Download,Upload,Eye,EyeOff,Monitor,KeyRound,Palette,LoaderCircle,StopCircle,Copy}from'lucide-react';import './style.css';import './ui/control-motion.css';import './ui/account.css';
import BilingualBubble,{LanguageSwitch,messageCopy} from './ui/BilingualBubble.jsx';
import {BLACKBOARD_RECEIPT_TEXT,latestSceneTurnStart} from './ui/scene-messages.mjs';
import CompanionSettings,{CloseDialog,UsageSummary} from './ui/CompanionSettings.jsx';
import TranslationSettings from './ui/TranslationSettings.jsx';
import {themeVariables,themeBackground,duration} from './ui/theme.mjs';
import {useSystemDark} from './ui/use-system-theme.mjs';
import {sceneClimateFor} from './ui/scene-time.mjs';
import SettingsShell from './ui/SettingsShell.jsx';
import ResourceReadinessNotice from './ui/ResourceReadinessNotice.jsx';
import {SETTINGS_PAGES,SETTINGS_ALIASES,settingsPage} from './ui/settings-pages.mjs';
import PreviewNotice from './dev/PreviewNotice.jsx';
import {readPreviewState,savePreviewState,readDevelopmentDraft,saveDevelopmentDraft} from './dev/preview-state.mjs';
import {loadPreviewModels} from './dev/preview-models.mjs';
const api=window.desktop;const uid=()=>crypto.randomUUID();
const browserModelPreview=import.meta.env.DEV&&!api;
const defaults={collapsed:false,side:'right',showAvatar:true,width:290,accent:'#477fd1',background:'#f1f6fc',reduce:false,bubbleLanguage:'zh',translationMode:'api',chatMode:'api',setupDismissedVersion:'',presentation:{scene:'classroom',spread:false,gaze:true},profiles:[{id:'default',name:'我的 API',base:'',model:''}],activeProfile:'default',conversations:[],activeConversation:null,personaEnabled:true,personaPromptMode:'detailed',persona:'',memory:'',useMemory:false};
const settingsIcons={settings:Settings,palette:Palette,chat:MessageCircle,key:KeyRound,audio:AudioLines,mic:Mic,eye:Eye,camera:Camera,globe:Globe,user:UserRound,users:Users,monitor:Monitor,brain:Brain,database:Database,sliders:SlidersHorizontal};
const navs=SETTINGS_PAGES.map(page=>[page.id,page.label,settingsIcons[page.icon]]);
const settingsAlias=SETTINGS_ALIASES;
function IconButton({title,children,onClick,disabled,className=''}){return <button type="button" className={'icon '+className} title={title} aria-label={title} onClick={onClick} disabled={disabled}>{children}</button>}
export default function App(){
const [s,setS]=useState(()=>normalizeCharacters(readPreviewState(defaults))),[ready,setReady]=useState(false),[account,setAccount]=useState(null),[loadedProfile,setLoadedProfile]=useState('guest'),[accountGate,setAccountGate]=useState(false),[modal,setModalValue]=useState(null),[visionOpen,setVisionOpen]=useState(false),[visionReturn,setVisionReturn]=useState(false),[visionPrompt,setVisionPrompt]=useState('请用中文说明这张截图中的内容。'),[setupFeatures,setSetupFeatures]=useState(['chat','translation','voice']),[draft,setDraft]=useState(readDevelopmentDraft),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[keys,setKeys]=useState([]),[character,setCharacter]=useState({version:'1.1.0'}),[characterText,setCharacterText]=useState(''),[readingCharacter,setReadingCharacter]=useState(false);
const [voice,setVoice]=useState(voiceDefaults),[voiceStatus,setVoiceStatus]=useState({phase:'unloaded'}),[speechState,setSpeechState]=useState({phase:'idle'}),[translationStatus,setTranslationStatus]=useState({phase:'unloaded'}),[companions,setCompanions]=useState({mode:'none',closeAction:'model',usage:{}}),[closeOpen,setCloseOpen]=useState(false),[closing,setClosing]=useState(false),[closeVisual,setCloseVisual]=useState(false),[confirmation,setConfirmation]=useState(null),[setupOpen,setSetupOpen]=useState(false),[setupStatus,setSetupStatus]=useState({phase:'checking',steps:[]}),[localStatus,setLocalStatus]=useState({phase:'unloaded'}),[contentWidth,setContentWidth]=useState(900),[layoutGap,setLayoutGap]=useState(18);
useEffect(()=>{savePreviewState(s)},[s]);
useEffect(()=>{if(!account||account.profileId!==loadedProfile)return;const isAccount=account.mode==='account',clouds=isAccount?(account.cloudSkins||[]):[],rawAffection=Number(account.progress?.affection),rawLoginDays=Number(account.progress?.loginDays),cloudAffection=isAccount&&Number.isFinite(rawAffection)?rawAffection:undefined,cloudLoginDays=isAccount&&Number.isFinite(rawLoginDays)?rawLoginDays:undefined;setS(current=>{const relationship=current.relationship||{},existing=Array.isArray(relationship.cloudUnlocked)?relationship.cloudUnlocked:[],sameClouds=existing.length===clouds.length&&existing.every((id,index)=>id===clouds[index]);if(sameClouds&&relationship.cloudAuthoritative===isAccount&&relationship.cloudAffection===cloudAffection&&relationship.cloudLoginDays===cloudLoginDays)return current;return {...current,relationship:{...relationship,cloudUnlocked:clouds,cloudAuthoritative:isAccount,cloudAffection,cloudLoginDays}}})},[account?.profileId,account?.mode,account?.cloudSkins?.join('|'),account?.progress?.affection,account?.progress?.loginDays,loadedProfile]);
useEffect(()=>{saveDevelopmentDraft(draft)},[draft]);
const [avatarReply,setAvatarReply]=useState(null);
const [handbookCharacterId,setHandbookCharacterId]=useState(null),[handbookCounts,setHandbookCounts]=useState({}),[handbookUnread,setHandbookUnread]=useState({}),[composerPhoto,setComposerPhoto]=useState(null);
const [models,setModels]=useState(()=>(api?.characterModelCatalog||browserModelPreview)?[]:modelCatalog.models);
const [voiceStatusLoaded,setVoiceStatusLoaded]=useState(false);
const [voiceWizardOpen,setVoiceWizardOpen]=useState(false);
// The desktop handoff may choose a different side for this presentation only.
// Keep the user's saved side untouched and correlate every measurement reply.
const [handoffSide,setHandoffSide]=useState(null),[layoutRequest,setLayoutRequest]=useState(null);
const layoutPending=useRef(null),layoutCommitted=useRef(null),layoutSequence=useRef(-1),layoutRequestRef=useRef(null);
const pendingVoiceStop=useRef(Promise.resolve()),closeVisualEpoch=useRef(0),replyEntranceIds=useRef(new Set()),avatarRectRef=useRef(null);
function updateCloseVisual(value){closeVisualEpoch.current++;setCloseVisual(value);return closeVisualEpoch.current}
const [currentWallpaperId,setCurrentWallpaperId]=useState(null),[wallpaperSelectionRevision,setWallpaperSelectionRevision]=useState(0);
const [apiInitialTask,setApiInitialTask]=useState('');
const [characterCreateRequest,setCharacterCreateRequest]=useState(0);
const [sceneGallery,setSceneGallery]=useState(null),[sceneMotion,setSceneMotion]=useState(true),[sceneSunlight,setSceneSunlight]=useState(null),backdropRenderer=useRef(null);
const [importedScenes,setImportedScenes]=useState([]),[sceneLibraryStatus,setSceneLibraryStatus]=useState(null),sceneLibraryBusy=useRef(false);
useEffect(()=>{let active=true;api?.sceneList?.().then(items=>{if(active)setImportedScenes(items)}).catch(error=>{if(active)setSceneLibraryStatus({error:true,message:friendlyError(error,'无法读取导入的场景。')})});return()=>{active=false}},[]);
const blackboardRef=useRef(null),blackboardRequest=useRef(null),blackboardQueued=useRef(null);
const [blackboardWake,setBlackboardWake]=useState(0);
const boardContext=useRef({scene:s.presentation?.scene,character:s.activeCharacter,epoch:0});
if(boardContext.current.scene!==s.presentation?.scene||boardContext.current.character!==s.activeCharacter)boardContext.current={scene:s.presentation?.scene,character:s.activeCharacter,epoch:boardContext.current.epoch+1};
useLayoutEffect(()=>{blackboardRef.current?.setAssistantText('');},[s.activeCharacter,s.activeConversation,s.presentation?.scene]);
const reducedMotion=useReducedMotion(s.reduce);
const systemDark=useSystemDark(),liveSceneClimate=useSceneClimate(s.presentation?.liveWeather===true);
const sceneClimate=sceneClimateFor(s.presentation,liveSceneClimate),daylightHour=sceneClimate.timeOfDay;
const sceneView=s.presentation?.sceneViews?.[s.presentation?.scene];
const wallpaperSettings=presentationConfig(s.presentation).wallpaper;
const sceneAvailable=Boolean(presentationConfig(s.presentation).sceneEnabled)&&!(wallpaperSettings.enabled&&wallpaperSettings.items.length);
const citySceneActive=sceneAvailable&&s.presentation?.spread===true;
const profileEpoch=useRef(0),profileReload=useRef(null),migratingDates=useRef(false),creatingCharacter=useRef(false),modelSelectionEpoch=useRef(0),settingsRoute=useRef(null),settingsReturnFocus=useRef(null),sendRef=useRef(null),captionRef=useRef(null),captionSource=useRef(null),captionWork=useRef(null),mainRef=useRef(null),setupPrompted=useRef(false),sref=useRef(s),activeRequest=useRef(null),scroll=useRef(null),pinned=useRef(true),voiceRef=useRef(voice),speechRef=useRef(null),playerRef=useRef(null),previewSequence=useRef(0),previewRequest=useRef(null),voiceReady=useRef(false),voiceSync=useRef(new VoiceConfigSync(voiceDefaults));sref.current=s;voiceRef.current=voice;
function acceptVoice(value){const next=voiceSync.current.receive(value);voiceRef.current=next;setVoice(next);}
function editVoice(patch){const next=voiceSync.current.edit(patch);voiceRef.current=next;setVoice(next);}
async function saveVoice(){const latest=await voiceSync.current.save({write:patch=>api.voicePatch(patch),read:()=>api.voiceSettings()});acceptVoice(latest);return latest;}
function setModal(value){const next=settingsPage(value);if(next&&!settingsRoute.current)settingsReturnFocus.current=document.activeElement;settingsRoute.current=next;if(next!=='characters')setCharacterCreateRequest(0);setModalValue(next);}
useEffect(()=>{if(modal||!settingsReturnFocus.current)return;const previous=settingsReturnFocus.current;settingsReturnFocus.current=null;const frame=requestAnimationFrame(()=>{if(previous?.isConnected&&!document.querySelector('.modal-backdrop'))previous.focus?.({preventScroll:true});});return()=>cancelAnimationFrame(frame);},[Boolean(modal)]);
function openSetup(features){setSetupFeatures(features||(['local'].includes(modal)?['chat']:modal==='translation'?['translation']:['voice','voice-resources','voice-advanced'].includes(modal)?['voice']:['chat','translation','voice','pet']));setSetupOpen(true)}
function copyReply(message){const value=messageCopy(message,message.bubbleLanguage||s.bubbleLanguage);Promise.resolve().then(()=>api?.copyText?api.copyText(value):navigator.clipboard.writeText(value)).catch(()=>setError('复制失败，请检查系统剪贴板是否可用。'))}
if(!playerRef.current)playerRef.current=new AudioPlayer();
if(!speechRef.current)speechRef.current=new SpeechSession({japaneseOnly:true,settings:()=>voiceRef.current,bridge:{begin:id=>api?.voiceBegin(id),prewarm:id=>api?.voicePrewarm(id),synthesize:(id,text)=>api.voiceSynthesize(id,text),synthesizeBatch:api?.voiceSynthesizeBatch?((id,texts)=>api.voiceSynthesizeBatch(id,texts)):undefined,stop:id=>api?.voiceStop(id)},player:playerRef.current,onState:state=>setSpeechState({...state,error:state.error?friendlyError(state.error,'语音没有准备好，请打开声音设置。'):undefined})});
function stopSpeech(){captionSource.current=null;captionWork.current=null;previewSequence.current++;if(previewRequest.current){api?.translationCancel?.(previewRequest.current).catch(()=>{});previewRequest.current=null}speechRef.current.cancel();api?.voiceStop().catch(()=>{})}
function effectiveVoiceRoute(state){const character=state.characters?.find(item=>item.id===state.activeCharacter),voiceId=character?.voiceId||'';if(voiceId==='none')return 'unassigned';if(voiceId==='yukino-e2')return 'builtin-local';if(voiceId)return voiceId;const management=state.apiManagement,route=management?.taskRoutes?.tts??'builtin-local';return route==='inherit'?management?.defaultConfigId:route;}
function effectiveSpeechLanguage(state){return state.characters?.find(item=>item.id===state.activeCharacter)?.voiceLanguage==='zh'?'zh':'ja';}
function cloudVoiceSelected(state){const id=effectiveVoiceRoute(state);return Boolean(state.apiManagement?.configs?.some(item=>item.id===id&&item.providerId==='dashscope-tts'&&item.capabilities?.includes('tts')));}
async function voicePrepared({automatic=false,isCurrent=()=>true}={}){if(sref.current.characters?.find(item=>item.id===sref.current.activeCharacter)?.voiceId==='none')throw Error('当前角色设置为不使用语音。');const config=await saveVoice();await api.save(sref.current);if(cloudVoiceSelected(sref.current)||sref.current.characters?.find(item=>item.id===sref.current.activeCharacter)?.voiceId==='yukino-e2')return isCurrent();const status=await api.voiceStatus();if(!isCurrent())return false;setVoiceStatus(status);const missing=status.needsSetup??['python','root','gpt','sovits','reference','bert','hubert','promptText'].some(key=>!config[key]);if(missing){setSpeechState({phase:'error',error:friendlyError(status.message||'语音资源尚未准备好，请完成声音配置。')});if(!automatic)setModal('voice');else api?.companionChatError?.({kind:'voice',message:'语音资源尚未准备，提醒文字已显示。'}).catch(()=>{});return false;}return true;}
function prepareSpeech(id){if(!api)return;playerRef.current.unlock().catch(e=>setSpeechState({phase:'error',error:'无法播放声音：'+e.message}));speechRef.current.japaneseOnly=effectiveSpeechLanguage(sref.current)==='ja';speechRef.current.start(id)}
async function previewSpeech(input){
 if(!api){setSpeechState({phase:'error',error:'请在桌面版使用语音'});return}
 const outputRoute=effectiveVoiceRoute(sref.current);if(input?.automatic===true&&outputRoute!=='builtin-local'&&!cloudVoiceSelected(sref.current))return;
 if(input?.onlyIfIdle&&(busy||activeRequest.current||speechRef.current.current||captionWork.current||previewRequest.current))return;
 if(busy){setSpeechState({phase:'error',error:'请先停止当前回复，再试听或朗读历史消息'});return}
 if(!input?.onlyIfIdle)stopSpeech();
 captionSource.current=input?.captionSource||null;const sequence=previewSequence.current,id=uid(),source=sref.current;const context=value=>{const p=value.profiles?.find(p=>p.id===value.activeProfile)||{};return JSON.stringify([value.activeCharacter,value.activeProfile,value.chatMode,value.translationMode,p.base,p.model,value.apiManagement||null]);};captionWork.current=id;const initialContext=context(source),isCurrent=()=>sequence===previewSequence.current&&context(sref.current)===initialContext&&(input.automatic!==true||voiceRef.current.enabled)&&(!input.onlyIfIdle||(!activeRequest.current&&!speechRef.current.current&&sref.current.avatarTouchEnabled!==false&&characterFor(sref.current).modelId===input.modelId));
 try{
  const noTranslation=sref.current.translationMode==='none',language=input?.silent?'ja':effectiveSpeechLanguage(sref.current);
  let text=typeof input==='string'?input:(input.onlyIfIdle?input.text:language==='zh'||noTranslation?input.zh||input.content||input.text||'':input.text||input.ja||input.zh||input.content||'');
  const japanese=typeof input==='object'&&(input.language==='ja'||Boolean(input.ja));
  if(!input.silent){if(!await voicePrepared({automatic:input.automatic===true,isCurrent}))return;playerRef.current.unlock().catch(()=>{});}
  if(!isCurrent())return;
  if(language==='ja'&&!japanese&&!noTranslation){previewRequest.current=id;setSpeechState({phase:'translating'});const result=await api.translate({text,requestId:id,mode:sref.current.chatMode,profileId:sref.current.activeProfile});text=result.text;if(previewRequest.current===id)previewRequest.current=null;}
  if(!isCurrent())return;
  if(!text?.trim())throw Error(noTranslation?'回复原文为空，未开始朗读。':'日文版本为空，未开始朗读。');
  if(language==='ja'&&typeof input==='object'&&input.id&&!input.ja&&!noTranslation){setS(prev=>({...prev,conversations:prev.conversations.map(c=>({...c,messages:c.messages.map(m=>m.id===input.id?{...m,zh:m.zh||m.content,ja:text,translationStatus:'ready',translationError:undefined}:m)}))}))}
  if(input.silent){setSpeechState({phase:'idle'});return}
  recordUse('manual-voice');prepareSpeech(id);const job=speechRef.current.current;speechRef.current.push(text);speechRef.current.finish();return await job.completion;
 }catch(e){if(previewRequest.current===id)previewRequest.current=null;if(sequence===previewSequence.current)setSpeechState({phase:'error',error:(input.silent?'日文翻译未完成：':'朗读未开始：')+friendlyError(e)});return {completed:false,error:friendlyError(e)};}finally{if(captionWork.current===id)captionWork.current=null;}
}
useEffect(()=>{if(!api)return;api.voiceSettings().then(v=>{voiceReady.current=true;acceptVoice(v)}).catch(e=>setSpeechState({phase:'error',error:e.message}));api.voiceStatus().then(value=>{setVoiceStatus(value);setVoiceStatusLoaded(true);}).catch(()=>{});const off=api.onVoiceStatus(setVoiceStatus),configOff=api.onVoiceConfig?.(acceptVoice);return()=>{off();configOff?.();previewSequence.current++;speechRef.current.cancel();playerRef.current.dispose()}},[]);
useEffect(()=>{playerRef.current.setVolume(voice.volume);if(voiceReady.current&&api&&voiceSync.current.dirty.size){const timer=setTimeout(()=>saveVoice().catch(e=>setSpeechState({phase:'error',error:friendlyError(e)})),350);return()=>clearTimeout(timer)}},[voice]);
useEffect(()=>{if(!voice.enabled)stopSpeech()},[voice.enabled]);
useEffect(()=>{stopSpeech()},[voice.engine,voice.aquaPython,voice.aquaGraph,voice.gpt,voice.sovits,voice.reference,voice.promptText,voice.version,voice.device,voice.speed]);
useEffect(()=>{stopSpeech()},[s.apiManagement?.taskRoutes?.tts]);
const speechSequence=useRef(0);
useEffect(()=>{if(!api?.companionSpeech)return;const relay=new SpeechSnapshotRelay({player:playerRef.current,send:value=>api.companionSpeech(value),characterId:()=>sref.current.activeCharacter,nextSequence:()=>++speechSequence.current});relay.tick();const timer=setInterval(()=>relay.tick(),33);return()=>{clearInterval(timer);void relay.dispose()}},[]);
async function reloadAccountProfile(){
  if(profileReload.current)return profileReload.current;
  profileReload.current=(async()=>{
    profileEpoch.current+=1;
    try{
      const {state,keyIds,character,profileId}=await api.load();
      if(profileId)setLoadedProfile(profileId);
      setS(normalizeCharacters({...defaults,...(state||{}),chatMode:(state?.chatMode)||((state?.profiles||[]).some(profile=>profile.base&&profile.model)?'api':'local')}));
      setKeys(Array.isArray(keyIds)?keyIds:[]);
      if(character)setCharacter(character);
      setModal(null);setVisionOpen(false);setSceneGallery(null);setBusy(false);setDraft('');
      stopSpeech();
      const nextAccount=await api.accountState?.().catch(()=>null);
      if(nextAccount?.ok)setAccount(nextAccount.state);
    }catch(error){setError('切换本地档案失败：'+(error?.message||error))}
    finally{profileReload.current=null}
  })();
  return profileReload.current;
}
useEffect(()=>{if(!api){setReady(true);return}let active=true;api.load().then(({state,keyIds,character,profileId})=>{if(!active)return;if(profileId)setLoadedProfile(profileId);if(state)setS(normalizeCharacters({...defaults,...state,chatMode:state.chatMode||((state.profiles||[]).some(profile=>profile.base&&profile.model)?'api':'local')}));if(character)setCharacter(character);setKeys(keyIds);setReady(true)}).catch(e=>setError(e.message));api.accountState?.().then(result=>{if(!active)return;if(result?.ok){setAccount(result.state);if(!result.state.onboardingComplete)setAccountGate(true)}}).catch(()=>{});api.translationStatus().then(setTranslationStatus).catch(e=>setTranslationStatus({phase:'error',error:e.message}));api.companionState().then(setCompanions).catch(e=>setError(e.message));const offs=[api.onTranslationStatus(v=>setTranslationStatus(old=>({...old,...v}))),api.onCompanionState(setCompanions),api.onAccountState?.(value=>{if(value)setAccount(value)}),api.onAccountProfile?.(()=>{void reloadAccountProfile()}),api.onCloseRequested(()=>{updateCloseVisual(false);setCloseOpen(true)}),api.onCloseFeedback?.(value=>updateCloseVisual(value?.phase==='start')),api.onOpenSettings?.(pane=>setModal(navs.some(([id])=>id===(settingsAlias[pane]||pane))?pane:'characters')),api.onError(value=>setError(typeof value==='string'?value:value?.message||'应用发生异常')),api.onFlushState(async({id})=>{try{await api.save(sref.current);await api.flushComplete(id,true)}catch(e){setError('保存失败：'+e.message);await api.flushComplete(id,false)}})];return()=>{active=false;offs.forEach(off=>off?.())}},[]);
useEffect(()=>{if(ready&&api){const epoch=profileEpoch.current;const timer=setTimeout(()=>{if(epoch!==profileEpoch.current)return;api.save(s).catch(e=>setError('保存失败：'+e.message))},300);return()=>clearTimeout(timer)}},[s,ready]);
useEffect(()=>{if(!api?.onAvatarHandoff)return;return api.onAvatarHandoff(message=>{
 if(!Number.isSafeInteger(message?.sequence)||message.sequence<0)return;
 if(message.phase==='measure'){
  if(message.side!=='current'||!Number.isSafeInteger(message.requestId)||message.requestId<0)return;
  const rect=avatarRectRef.current?.()||null;
  api.avatarLayoutReady?.({...message,rect,preferredSide:sref.current.side==='left'?'left':'right'}).catch(()=>{});
 }else if(message.phase==='layout'){
  if(!['left','right'].includes(message.side)||!Number.isSafeInteger(message.requestId)||message.requestId<0||message.sequence<layoutSequence.current)return;
  if(message.sequence>layoutSequence.current){layoutSequence.current=message.sequence;layoutPending.current={sequence:message.sequence,prior:layoutCommitted.current};}
  if(layoutPending.current?.sequence!==message.sequence)return;
  const request={sequence:message.sequence,requestId:message.requestId,side:message.side};layoutPending.current.side=message.side;layoutRequestRef.current=request;setHandoffSide(message.side);setLayoutRequest(request);
 }else if(message.phase==='finish'&&layoutPending.current?.sequence===message.sequence){
  layoutCommitted.current=layoutPending.current.side;layoutPending.current=null;layoutRequestRef.current=null;setLayoutRequest(null);
 }else if(message.phase==='cancel'&&layoutPending.current?.sequence===message.sequence){
  setHandoffSide(layoutPending.current.prior);layoutPending.current=null;layoutRequestRef.current=null;setLayoutRequest(null);
 }
});},[]);
useEffect(()=>{if(!layoutRequest||!api?.avatarLayoutReady)return;
 const timer=setTimeout(()=>{
  if(layoutRequestRef.current!==layoutRequest)return;
  const host=mainRef.current?.querySelector('.character-model-host');
  const bounds=host?.getBoundingClientRect();
  const rect=!modal&&!sceneGallery&&s.showAvatar&&host&&!host.hidden&&bounds?.width>0&&bounds?.height>0?{x:bounds.left,y:bounds.top,width:bounds.width,height:bounds.height}:null;
  api.avatarLayoutReady({...layoutRequest,rect,preferredSide:sref.current.side==='left'?'left':'right'}).catch(()=>{});
 },0);
 return()=>clearTimeout(timer);
},[layoutRequest,modal,sceneGallery,s.showAvatar]);
useEffect(()=>{if(!api)return;api.localChatStatus?.().then(setLocalStatus).catch(error=>setLocalStatus({phase:'error',error:friendlyError(error)}));api.setupStatus?.({features:[]}).then(acceptSetupStatus).catch(error=>setSetupStatus({phase:'error',error:friendlyError(error),steps:[]}));const offs=[api.onLocalChatStatus?.(setLocalStatus),api.onSetupStatus?.(acceptSetupStatus)];return()=>offs.forEach(off=>off?.());},[]);
useEffect(()=>{if(ready&&api&&!setupPrompted.current){setupPrompted.current=true;if(s.setupDismissedVersion!=='0.4.0-base.1')setSetupOpen(true)}},[ready]);
useEffect(()=>{if(ready&&voiceStatusLoaded&&!setupOpen&&s.setupDismissedVersion==='0.4.0-base.1'&&!s.voiceChatWizard&&!voiceStatus.configured){patch({voiceChatWizard:{version:1,status:'not-configured',step:0,evidence:{}}});setVoiceWizardOpen(true);}},[ready,voiceStatusLoaded,setupOpen,s.setupDismissedVersion,Boolean(s.voiceChatWizard),voiceStatus.configured]);
useEffect(()=>{if(voiceWizardOpen){stopSpeech();api?.asrStop?.({}).catch(()=>{});}},[voiceWizardOpen]);
useLayoutEffect(()=>{const main=mainRef.current;if(!main)return;function measure(){if(!main.clientWidth)return;const style=getComputedStyle(main);setContentWidth(Math.max(0,main.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)));setLayoutGap(parseFloat(style.columnGap)||18)}measure();const observer=new ResizeObserver(measure);observer.observe(main);return()=>observer.disconnect()},[]);
function acceptSetupStatus(next){setSetupStatus(previous=>next&&(next.revision||0)>=(previous.revision||0)&&(next.requestId||0)>=(previous.requestId||0)?next:previous)}
function dismissSetup(){setSetupOpen(false);patch({setupDismissedVersion:'0.4.0-base.1'});}
async function setupFinished(){try{if(api?.voiceSettings){const value=await api.voiceSettings();acceptVoice(value)}if(api?.localChatStatus)setLocalStatus(await api.localChatStatus());if(api?.translationStatus)setTranslationStatus(await api.translationStatus());}catch(error){setError(friendlyError(error));}}
function patchPanel(value){if(value.side!==undefined){const request=layoutRequestRef.current;if(request)api?.avatarLayoutReady?.({...request,rect:null,preferredSide:value.side}).catch(()=>{});layoutPending.current=null;layoutCommitted.current=null;layoutRequestRef.current=null;setLayoutRequest(null);setHandoffSide(null);}patch({...value,...(value.width!==undefined?{width:clampCharacterWidth(value.width,contentWidth,layoutGap)}:{})});}
function sweepBlackboard(rect){
 // Retain the captured receipt if it waits behind another reply.
 return sweepBoard(blackboardRef.current,rect,snapshot=>void submitBlackboard(snapshot,{idle:true}));
}
async function submitBlackboard(snapshot=blackboardRef.current?.snapshot(),{idle=false}={}){
 if(!snapshot)return true;
 const running=blackboardRequest.current;
 if(running&&running.snapshot.owner===snapshot.owner&&running.snapshot.revision===snapshot.revision)return running.task;
 if(running||busy||activeRequest.current){blackboardQueued.current={snapshot,idle,controller:blackboardRef.current,characterId:sref.current.activeCharacter,conversationId:activeRequest.current?.cid||sref.current.activeConversation};return false;}
 const controller=blackboardRef.current;
 const task=(async()=>{const result=await sendRef.current(BLACKBOARD_RECEIPT_TEXT,{image:snapshot.image,fromBlackboard:true,onAccepted:()=>controller?.clear(snapshot)});return result?.accepted===true;})();
 const request={task,snapshot};blackboardRequest.current=request;
 try{return await task}finally{if(blackboardRequest.current===request){blackboardRequest.current=null;setBlackboardWake(value=>value+1);}}
}
useEffect(()=>{const pending=blackboardQueued.current;if(busy||activeRequest.current||blackboardRequest.current||!pending)return;blackboardQueued.current=null;if(pending.characterId!==sref.current.activeCharacter||pending.conversationId!==sref.current.activeConversation){setError('对话已切换，未发送的黑板笔迹已保留。');return;}const snapshot=pending.idle?(pending.controller?.marks.some(mark=>mark.revision<=pending.snapshot.revision)?pending.snapshot:null):pending.controller?.snapshot();if(snapshot)void submitBlackboard(snapshot,{idle:pending.idle});},[busy,blackboardWake]);
function selectScene(id){setS(current=>{const presentation=presentationConfig({...current.presentation,scene:id});return {...current,presentation:{...current.presentation,...presentation,sceneEnabled:true,wallpaper:{...presentation.wallpaper,enabled:false}}};});}
function changeSceneView(id,changes){
 setS(current=>{
  const presentation=current.presentation||{},sceneViews={...presentation.sceneViews};
  if(changes)sceneViews[id]=sceneViewConfig({...sceneViews[id],...changes});else delete sceneViews[id];
  return {...current,presentation:{...presentation,sceneViews}};
 });
}
async function importScene(){
 if(sceneLibraryBusy.current)return;
 if(!api?.sceneImport){setSceneLibraryStatus({error:true,message:'请在桌面版导入本机场景。'});return;}
 sceneLibraryBusy.current=true;setSceneLibraryStatus({pending:true});let entry;
 try{
  entry=await api.sceneImport();
  if(!entry){setSceneLibraryStatus(null);return;}
  const {validateImportedScene}=await import('./scenes/imported-scene.mjs');
  await validateImportedScene(entry.id);
  setImportedScenes(items=>[...items,entry]);selectScene(entry.id);
  setSceneLibraryStatus({message:`已导入「${entry.label}」。`});
 }catch(error){
  if(entry)await api.sceneRemove(entry.id).catch(()=>{});
  setSceneLibraryStatus({error:true,message:friendlyError(error,'场景导入失败。')});
 }finally{sceneLibraryBusy.current=false;}
}
function confirmSceneRemoval(entry){
 setConfirmation({title:`移除「${entry.label}」？`,description:'将删除应用内保存的场景副本和构图设置。使用它作为默认场景的角色会清除此选择。',confirmLabel:'移除场景',destructive:true,onConfirm:()=>{setConfirmation(null);void removeScene(entry);}});
}
async function removeScene(entry){
 if(sceneLibraryBusy.current)return;
 sceneLibraryBusy.current=true;setSceneLibraryStatus({pending:true});
 try{
  await api.sceneRemove(entry.id);
  setImportedScenes(items=>items.filter(item=>item.id!==entry.id));
  setS(current=>{
   const presentation=current.presentation||{},sceneViews={...presentation.sceneViews};delete sceneViews[entry.id];
   const characters=current.characters.map(item=>item.defaultSceneId===entry.id?{...item,defaultSceneId:''}:item);
   return {...current,characters,presentation:{...presentation,scene: presentation.scene===entry.id?'classroom':presentation.scene,sceneViews}};
  });
  setSceneLibraryStatus({message:`已移除「${entry.label}」。`});
 }catch(error){setSceneLibraryStatus({error:true,message:friendlyError(error,'场景移除失败。')});}
 finally{sceneLibraryBusy.current=false;}
}
function changeSceneMotion(enabled){setSceneMotion(enabled);backdropRenderer.current?.setAnimationEnabled(enabled);}

const characterIdsKey=s.characters.map(item=>item.id).join('|');
const refreshHandbookCounts=()=>api?.handbookCounts?.(sref.current.characters.map(item=>item.id)).then(counts=>{if(counts&&typeof counts==='object')setHandbookCounts(counts)}).catch(()=>{});
useEffect(()=>{refreshHandbookCounts()},[characterIdsKey,loadedProfile]);
useEffect(()=>api?.onHandbookUpdated?.(payload=>{refreshHandbookCounts();if(payload?.characterId&&payload.characterId!==handbookCharacterId)setHandbookUnread(prev=>({...prev,[payload.characterId]:true}));}),[handbookCharacterId]);
function openHandbook(charId=sref.current.activeCharacter){setHandbookUnread(prev=>({...prev,[charId]:false}));setHandbookCharacterId(charId);}
async function pickComposerPhoto(){if(!api?.handbookPickPhoto)return;try{const picked=await api.handbookPickPhoto();if(picked?.dataUrl)setComposerPhoto(picked);}catch(err){setError(friendlyError(err,'选择照片失败。'));}}
useEffect(()=>api?.onChunk(({id,text})=>{if(activeRequest.current?.id!==id)return;const target=activeRequest.current;if(target.voiceStreaming&&target.speechLanguage==='zh'&&target.voiceGeneration===previewSequence.current&&typeof text==='string'){target.speechText=(target.speechText||'')+text;if(speechRef.current.current?.id===id)speechRef.current.push(text);}setS(prev=>({...prev,conversations:prev.conversations.map(c=>c.id===target.cid?{...c,messages:c.messages.map(m=>m.id===id?{...m,content:m.content+text}:m)}:c)}))}),[]);
useEffect(()=>api?.onMemoryExtracted?.(({characterId,expectedMemory,memories})=>setS(current=>recordExtractedMemories(current,characterId,memories,expectedMemory))),[]);
useEffect(()=>api?.onSpeechText?.(({id,text})=>{const target=activeRequest.current;if(!target||target.id!==id||!target.voiceStreaming||target.speechLanguage==='zh'||target.voiceGeneration!==previewSequence.current||typeof text!=='string')return;target.speechText=(target.speechText||'')+text;if(speechRef.current.current?.id===id)speechRef.current.push(text);}),[]);
useEffect(()=>{if(!citySceneActive&&pinned.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight},[s.conversations,busy,citySceneActive]);
useEffect(()=>{const onKey=e=>{if(e.defaultPrevented||voiceWizardOpen&&!setupOpen)return;if(e.key==='Escape'){if([...document.querySelectorAll('[role="listbox"],.character-scene-menu,.wardrobe-panel,.scene-menu-popover')].some(element=>element.getClientRects().length))return;if(visionOpen)setVisionOpen(false);else if(confirmation)setConfirmation(null);else if(setupOpen){dismissSetup()}else if(closeOpen)setCloseOpen(false);else setModal(null)}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[modal,closeOpen,Boolean(confirmation),setupOpen,visionOpen,voiceWizardOpen]);
useEffect(()=>{if(voiceWizardOpen&&!setupOpen||!closeOpen&&!confirmation&&!setupOpen&&!visionOpen)return;const previous=document.activeElement;const dialog=document.querySelector(visionOpen?'.vision-dialog':confirmation?'.confirm-dialog':setupOpen?'.setup-dialog':'.close-dialog');if(!dialog)return;const selector='button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]';const focusable=()=>[...dialog.querySelectorAll(selector)].filter(el=>el.getClientRects().length);focusable()[0]?.focus();function trap(event){if(event.key!=='Tab')return;const items=focusable();if(!items.length)return;const first=items[0],last=items.at(-1);if(event.shiftKey&&(document.activeElement===first||!dialog.contains(document.activeElement))){event.preventDefault();last.focus()}else if(!event.shiftKey&&(document.activeElement===last||!dialog.contains(document.activeElement))){event.preventDefault();first.focus()}}document.addEventListener('keydown',trap);return()=>{document.removeEventListener('keydown',trap);previous?.focus?.()}},[closeOpen,Boolean(confirmation),setupOpen,visionOpen,voiceWizardOpen]);
async function refreshModels(){
 try{
  if(!browserModelPreview){const next=await api?.characterModelCatalog?.();if(next?.models)setModels(next.models);return;}
  const next=await loadPreviewModels()??modelCatalog.models;
  const summer=next.find(model=>model.id==='summer-uniform-v2')||next.find(model=>model.runtimeCandidate==='summer-uniform');
  if(summer)setS(current=>{
   const selected=current.characters.find(item=>item.id===DEFAULT_CHARACTER_ID);
   if(next.some(model=>model.id===selected?.modelId))return current;
   return {...current,characters:current.characters.map(item=>item===selected?rememberCharacterModel(item,summer.id):item)};
  });
  setModels(next);
 }catch(error){if(browserModelPreview)setModels(modelCatalog.models);setError(friendlyError(error));}
}
useEffect(()=>{refreshModels()},[]);
useEffect(()=>{if(!ready||account?.mode!=='guest'||s.usedDateMigrationVersion===1||migratingDates.current||!companions.usage?.days||companions.usage.available===false)return;migratingDates.current=true;const days=companions.usage.days,source=sref.current,migrated=migrateRecordedUsageDates(source.usedDates,days),next={...source,usedDates:migrated.state,usedDateMigrationVersion:1,legacyUsedDateCount:migrated.imported};Promise.resolve(api?.save(next)).then(()=>setS(current=>{const latest=migrateRecordedUsageDates(current.usedDates,days);return {...current,usedDates:latest.state,usedDateMigrationVersion:1,legacyUsedDateCount:latest.imported}})).catch(error=>{migratingDates.current=false;setError('历史使用日期迁移未完成：'+friendlyError(error))})},[ready,account?.mode,s.usedDateMigrationVersion,companions.usage]);
async function openOfficialWebsite(){
 const url=officialLinks.website;
 if(typeof api?.openCommunity!=='function'){setNotice(`无法打开系统默认浏览器，请手动访问 ${url}`);return;}
 try{await api.openCommunity()}catch(error){setNotice(friendlyError(error)||`无法打开系统默认浏览器，请手动访问 ${url}`)}
}
function recordUse(type){setS(current=>({...current,usedDates:recordUsedDate(current.usedDates,{type}).state}));if(['message','pet-interaction','manual-voice'].includes(type))api?.accountEvent?.(type)?.catch?.(()=>{})}
const [avatarTouchFeedback,setAvatarTouchFeedback]=useState(null),touchPolicy=useRef(null),touchHandler=useRef(null);
const [touchReplies,setTouchReplies]=useState([]);
if(!touchPolicy.current)touchPolicy.current=createTouchInteraction();
useEffect(()=>{touchPolicy.current.clearPending();setAvatarTouchFeedback(null);},[s.activeCharacter,characterFor(s).modelId,s.avatarTouchEnabled,s.presentation?.avatarRenderer,companions.preferences?.interactionPaused,companions.preferences?.quietMode]);
useEffect(()=>{if(!avatarTouchFeedback)return;const timer=setTimeout(()=>setAvatarTouchFeedback(null),3500);return()=>clearTimeout(timer);},[avatarTouchFeedback]);
touchHandler.current=async (event,{desktop=false}={})=>{
 const source=sref.current;
 const modelId=characterFor(source).modelId,prefs=companions.preferences;
 if(!ready||source.activeCharacter!=='yukino'||!modelId||source.avatarTouchEnabled===false||prefs?.interactionPaused||prefs?.quietMode||desktop&&event.modelId!==modelId)return;
 const feedback=touchPolicy.current.accept(event);if(!feedback)return;
 const value={...feedback,characterId:'yukino',modelId};
 if(desktop)api?.avatarTouchFeedback?.({id:value.id,characterId:value.characterId,modelId,reaction:value.reaction}).catch(()=>{});else setAvatarTouchFeedback(value);
 const target=source.apiManagement?chatConfig:source.profiles.find(item=>item.id===source.activeProfile);
 let generated=null;
 if(event.zone==='head'&&source.presentation?.avatarRenderer!=='live2d'&&!busy&&!activeRequest.current&&effectiveChatMode==='api'&&target?.base&&target?.model&&api?.avatarTouchReply&&Math.random()<.5){
  const {id,base,model}=target;
  generated=await api.avatarTouchReply({reaction:value.reaction,gesture:event.gesture,target:{id,base,model}}).catch(()=>null);
  const latest=sref.current;
  if(latest.apiManagement!==source.apiManagement||latest.profiles!==source.profiles||latest.activeProfile!==source.activeProfile||latest.chatMode!==source.chatMode)generated=null;
 }
 setTouchReplies(current=>[...current,{
  ...value,...generated,conversationId:source.activeConversation,newConversationId:uid(),
  voice:feedback.voice&&event.voice!==false,replyMode:generated?'api':'preset',
 }]);
};
useEffect(()=>{
 // Chat preflight checks that the saved draft context has not changed.
 if(!touchReplies.length||['software-command','companion-preflight'].includes(activeRequest.current?.id))return;
 setTouchReplies(current=>current.filter(reply=>!touchReplies.includes(reply)));
 const source=sref.current;
 const activeReply=touchReplies.findLast(reply=>source.activeCharacter===reply.characterId&&source.activeConversation===reply.conversationId);
 if(activeReply)pinned.current=true;
 setS(current=>{
  for(const reply of touchReplies){
   const {characterId,conversationId,newConversationId,zh,ja,replyMode}=reply;
   const messageId='avatar-touch-'+reply.id;
   const conversation=current.conversations.find(item=>item.id===conversationId&&item.characterId===characterId);
   if(conversation?.messages.some(item=>item.id===messageId))continue;
   if(!conversation&&(conversationId||current.activeCharacter!==characterId||current.activeConversation))continue;
   const message={id:messageId,role:'assistant',content:zh,zh,ja,status:'done',source:'avatar-touch',replyMode};
   const conversations=conversation?current.conversations.map(item=>item===conversation?{...item,messages:[...item.messages,message]}:item)
    :[{id:newConversationId,characterId,title:'触摸互动',messages:[message]},...current.conversations];
   const relationship=reply.relationshipEvent==='touch-boundary'
    ?{relationship:advanceRelationship(current.relationship,{type:'touch-boundary',id:messageId})}:{};
   current={...current,activeConversation:conversation?current.activeConversation:newConversationId,conversations,
    usedDates:recordUsedDate(current.usedDates,{type:'pet-interaction'}).state,...relationship};
  }
  return current;
 });
 const prefs=companions.preferences;
 if(activeReply?.voice&&characterFor(source).modelId===activeReply.modelId&&source.avatarTouchEnabled!==false&&
  api&&voiceReady.current&&voiceRef.current.enabled&&prefs?.soundEnabled!==false&&!prefs?.quietMode&&!prefs?.interactionPaused&&
  !(prefs?.focusEnds>Date.now())&&(voiceStatus.configured||cloudVoiceSelected(source))){
  const language=effectiveSpeechLanguage(source);
  void previewSpeech({...activeReply,text:language==='ja'?activeReply.ja:activeReply.zh,language,automatic:true,onlyIfIdle:true,captionSource:'avatar-touch'});
 }
},[touchReplies,busy]);
useEffect(()=>api?.onCompanionUse?.(value=>{
 if(value?.beretPenalty){
  if(value.characterId===sref.current.activeCharacter)setS(current=>({...current,relationship:advanceRelationship(current.relationship,{type:'touch-boundary',id:value.beretPenalty.id})}));
  return;
 }
 if(value?.touch){if(value.characterId===sref.current.activeCharacter)touchHandler.current?.(value.touch,{desktop:true});}else recordUse('pet-interaction')
}),[]);
captionRef.current=value=>{if(value.characterId===sref.current.activeCharacter&&voiceRef.current.enabled&&!activeRequest.current&&!speechRef.current.current&&!captionWork.current)void previewSpeech({text:value.text,automatic:true,captionSource:value.source});};
useEffect(()=>api?.onCompanionCaption?.(value=>captionRef.current?.(value)),[]);
useEffect(()=>api?.onCompanionCaptionStop?.(value=>{if(captionSource.current===value.source)stopSpeech()}),[]);
function patch(v){setS(p=>{let value=v;if(p.apiManagement&&!v.apiManagement&&(v.chatMode||v.translationMode)){const management=managementFrom(p);value={...v,apiManagement:{...management,taskRoutes:{...management.taskRoutes,...(v.chatMode?{chat:v.chatMode==='local'?'builtin-local':'inherit'}:{}),...(v.translationMode?{translation:v.translationMode==='local'?'builtin-local':'inherit'}:{})}}};}return patchCharacterState(p,value);})}
function switchCharacter(id){if(busy)return;modelSelectionEpoch.current++;stopSpeech();setS(current=>selectCharacter(current,id));setDraft('');setError('')}
function openCharacterCreation(){setCharacterCreateRequest(value=>value+1);setModal('characters')}
function canChooseCharacterScene(id){return !id||Object.hasOwn(SCENES,id)||importedScenes.some(scene=>scene.id===id)}
function changeCharacterDefaultScene(id){if(!busy&&canChooseCharacterScene(id))setS(current=>updateCharacterDefaultScene(current,id))}
function openContactConversation(characterId,id){if(busy)return;modelSelectionEpoch.current++;stopSpeech();setS(current=>selectCharacterConversation(current,characterId,id));setDraft('');setError('');pinned.current=true}
function deleteContactConversation(c){setConfirmation({title:'删除这段对话？',description:'这段对话将从本机删除。个人记忆会保留，此操作无法撤销。',confirmLabel:'删除对话',destructive:true,onConfirm:()=>{stopSpeech();setS(current=>({...current,conversations:current.conversations.filter(x=>x.id!==c.id),activeConversation:current.activeConversation===c.id?null:current.activeConversation}));setConfirmation(null)}})}
async function updateModel(modelId){const entry=models.find(item=>item.id===modelId),source=sref.current;if(modelId&&!getSkinStatus(entry,{relationship:source.relationship,usedDates:source.usedDates}).unlocked){setError(entry?getSkinStatus(entry,{relationship:source.relationship,usedDates:source.usedDates}).reason:'模型尚未登记');return;}const seq=++modelSelectionEpoch.current,target=source.activeCharacter,next={...source,characters:source.characters.map(item=>item.id===target?rememberCharacterModel(item,modelId):item)};try{await api?.save(next);if(seq!==modelSelectionEpoch.current||sref.current.activeCharacter!==target)return;setS(current=>({...current,characters:current.characters.map(item=>item.id===target?rememberCharacterModel(item,modelId):item)}))}catch(error){setError(friendlyError(error))}}
async function updateVoiceLanguage(voiceLanguage){if(!['ja','zh'].includes(voiceLanguage)||busy)return;const source=sref.current,seq=++modelSelectionEpoch.current,target=source.activeCharacter,next={...source,characters:source.characters.map(item=>item.id===target?{...item,voiceLanguage}:item)};stopSpeech();try{await api?.save(next);if(seq!==modelSelectionEpoch.current||sref.current.activeCharacter!==target)return;setS(current=>({...current,characters:current.characters.map(item=>item.id===target?{...item,voiceLanguage}:item)}))}catch(error){if(seq===modelSelectionEpoch.current)setError(friendlyError(error))}}
const cloudProfile=account?.mode==='account'&&account.profileId===loadedProfile?loadedProfile:null;
async function backupCharacter(character){
 if(!cloudProfile)throw Error('请先登录账号。');
 const {id,name,persona}=character;
 const reply=await api.accountCharacterSave({profileId:cloudProfile,id,name,persona});
 if(!reply?.ok)throw Error(reply?.error?.message||'角色备份未完成。');
}
async function restoreCharacters(){
 const before=profileEpoch.current;
 const reply=await api.accountCharacters(cloudProfile);
 if(!reply?.ok)throw Error(reply?.error?.message||'读取角色备份失败。');
 if(profileEpoch.current!==before)throw Error('当前账号已切换。');
 const rows=reply.data.characters;
 const known=new Set(sref.current.characters.map(c=>c.id));
 const missing=rows.filter(c=>!known.has(c.id)).map(({id,name,persona})=>({
  id,name,persona,modelId:'',personaEnabled:false,builtin:false
 }));
 if(sref.current.characters.length+missing.length>100)throw Error('恢复后将超过本机角色上限。');
 if(missing.length)setS(current=>normalizeCharacters({...current,characters:[...current.characters,...missing.filter(row=>!current.characters.some(c=>c.id===row.id))]}));
 return missing.length;
}
async function addCharacter(input){
 if(creatingCharacter.current)return;const source=sref.current;
 if(input.defaultSceneId&&!canChooseCharacterScene(input.defaultSceneId))throw Error('该场景已不可用，请重新选择。');
 if(input.modelId&&!getSkinStatus(models.find(item=>item.id===input.modelId),{relationship:source.relationship,usedDates:source.usedDates}).unlocked)throw Error('该服装尚未解锁');
 const epoch=profileEpoch.current;
 creatingCharacter.current=true;const seq=++modelSelectionEpoch.current;stopSpeech();
 try{const next=createCharacter(source,input),created=next.characters.find(item=>item.id===next.activeCharacter);await api?.save(next);
  if (epoch!==profileEpoch.current) return;
  const shouldSelect=seq===modelSelectionEpoch.current&&sref.current.activeCharacter===source.activeCharacter&&!activeRequest.current;
  setS(current=>{const merged={...current,characters:[...current.characters.filter(item=>item.id!==created.id),created]};return shouldSelect&&current.activeCharacter===source.activeCharacter?selectCharacter(merged,created.id):merged});
  if(shouldSelect)setDraft('');setError('');
  if(cloudProfile){try{await backupCharacter(created)}catch(error){return {warning:'角色已保存在本机，云端备份未完成。'+error.message}}}
 }finally{creatingCharacter.current=false}
}


useEffect(()=>{if(!api)return;const offs=[api.onPetChat?.(({text,requestId})=>{Promise.resolve(sendRef.current?.(text,{requestId})).catch(error=>api.companionChatAck?.({requestId,accepted:false,error:error.message})).finally(()=>api.companionChatBusy?.(false).catch(()=>{}))}),api.onPetChatStop?.(()=>{stopSpeech();api.stop?.()}),api.onVisionOpen?.(()=>setVisionOpen(true))];return()=>offs.forEach(off=>off?.())},[]);
useEffect(()=>{api?.companionChatBusy?.(busy).catch(()=>{})},[busy]);
useEffect(()=>{api?.companionSpeechBusy?.(!['idle','error'].includes(speechState.phase)).catch(()=>{})},[speechState.phase]);
const management=managementFrom(s),chatRoute=management.taskRoutes.chat,chatConfig=management.configs.find(item=>item.id===(chatRoute==='inherit'?management.defaultConfigId:chatRoute));
const effectiveChatMode=s.apiManagement?(chatRoute==='builtin-local'?'local':'api'):s.chatMode;
const visionRoute=management.taskRoutes.vision,visionConfig=management.configs.find(item=>item.id===(visionRoute==='inherit'?management.defaultConfigId:visionRoute));
const translationMode=s.apiManagement?translationModeFromRoute(management.taskRoutes.translation):(s.translationMode==='none'?'none':s.translationMode);
const ttsRoute=management.taskRoutes.tts||'builtin-local',voiceOutputValue=ttsRoute==='inherit'?(management.defaultConfigId||'builtin-local'):ttsRoute;
const voiceOutputConfigs=management.configs.filter(item=>(item.capabilities||[]).includes('tts'));
function setTranslationMode(mode){patch({translationMode:mode,apiManagement:{...management,taskRoutes:{...management.taskRoutes,translation:translationRouteFor(mode)}}})}
function setVoiceOutput(value){patch({apiManagement:{...management,taskRoutes:{...management.taskRoutes,tts:value}}})}
const characterVoices=[{id:'yukino-e2',label:'雪乃 · 内置默认声音',kind:'local'},...voiceOutputConfigs.filter(item=>(item.capabilities||[]).includes('tts')).map(item=>({id:item.id,label:item.name||'云端音色',kind:'cloud'}))];
const currentCharacter=characterFor(s),profile=chatConfig||s.profiles.find(p=>p.id===s.activeProfile)||s.profiles[0]||{},visionProfile=s.apiManagement?{...visionConfig,visionEnabled:visionConfig?.capabilities?.includes('vision')===true}:profile,conversation=s.conversations.find(c=>c.id===s.activeConversation),messages=conversation?.messages||[];
const latestMessage=messages.at(-1);
const lastTurnStartIndex=latestSceneTurnStart(messages);
useLayoutEffect(()=>{
 const viewport=scroll.current;
 if(!citySceneActive||!viewport)return;
 const turn=viewport.querySelector('.messages')?.children[lastTurnStartIndex];
 if(!turn)return;
 const top=viewport.scrollTop+turn.getBoundingClientRect().top-viewport.getBoundingClientRect().top-12;
 viewport.scrollTo({top,behavior:'instant'});
},[citySceneActive,s.activeConversation,latestMessage?.id,lastTurnStartIndex]);
let ownLocalModel=effectiveChatMode==='local';try{ownLocalModel=ownLocalModel||profile.model==='oregairu-small'&&['127.0.0.1','localhost','[::1]'].includes(new URL(profile.base).hostname)}catch{}
async function newChat(){if(busy||blackboardRequest.current)return;if(!await submitBlackboard())return;stopSpeech();patch({activeConversation:null});setDraft('');setError('');pinned.current=true}
function interruptConversation(){const previous=activeRequest.current;stopSpeech();if(previous?.id)setS(current=>({...current,conversations:current.conversations.map(conversation=>({...conversation,messages:conversation.messages.map(message=>message.id===previous.id?{...message,status:'stopped'}:message)}))}));activeRequest.current=null;setBusy(false);pendingVoiceStop.current=Promise.resolve(api?.stop?.()).catch(()=>{});return pendingVoiceStop.current;}
async function send(text=draft,{requestId,verifyVoiceChain=false,fromVoice=false,image,fromBlackboard=false,onAccepted}={}){
 const attachedPhoto=!image&&!fromBlackboard&&!fromVoice&&composerPhoto?.dataUrl?composerPhoto.dataUrl:null;
 const effectiveImage=image||attachedPhoto||undefined;
 const effectiveText=text.trim()||(attachedPhoto?'给你看一张照片。':'');
 const outputRoute=effectiveVoiceRoute(sref.current),speechLanguage=effectiveSpeechLanguage(sref.current),ttsEnabled=outputRoute==='builtin-local'||cloudVoiceSelected(sref.current);
 const stages={chat:false,translation:false,synthesis:false,playback:false},wantVoice=ttsEnabled&&(verifyVoiceChain||voiceRef.current.enabled);
 const rejectExternal=message=>{if(requestId)api?.companionChatAck?.({requestId,accepted:false,error:message}).catch(()=>{});};
 if(!effectiveText||busy&&!fromVoice||activeRequest.current){rejectExternal('正在回复或输入为空，请稍后重试。');if(fromVoice)throw Error('已收到转写，但当前回复尚未停止。请稍后再说或启用语音打断。');return;}if(!api){setError('这是界面预览，请在桌面版中配置并使用 API。黑板笔迹已保留。');return}
 // Software commands are local actions and remain available before a chat
 // model or its multi-gigabyte runtime has been configured.
 if(!effectiveImage&&api.conversationCommand){
  const reservation={id:'software-command',requestId,source:sref.current,stopEpoch:previewSequence.current};activeRequest.current=reservation;setBusy(true);
  const current=()=>activeRequest.current===reservation&&sref.current===reservation.source&&reservation.source===s&&previewSequence.current===reservation.stopEpoch;
  let recorded=false;
  try{
   const command=await api.conversationCommand({text:effectiveText,...(requestId?{requestId}:{})});
   if(!current()){rejectExternal('角色、设置或会话已变化，本条消息已取消。');return {accepted:false};}
   if(command.handled){
    if(requestId&&!await api.companionChatAck({requestId,accepted:true}))return {accepted:false};
    if(!current()){if(requestId)api.companionChatError?.('角色、设置或会话已变化，本条消息已取消。').catch(()=>{});return {accepted:true};}
    const cid=conversation?.id||uid(),id=uid(),bilingual=command.bilingual;
    const append=[{id:uid(),role:'user',content:effectiveText},{id,role:'assistant',...bilingual,content:bilingual.zh,status:'done'}];
    const next={...s,usedDates:recordUsedDate(s.usedDates,{type:'message'}).state,activeConversation:cid,conversations:conversation?s.conversations.map(c=>c.id===cid?{...c,messages:[...c.messages,...append]}:c):[{id:cid,characterId:s.activeCharacter,title:effectiveText.slice(0,24),messages:append},...s.conversations]};
    recorded=true;replyEntranceIds.current.add(id);stopSpeech();setS(next);api?.accountEvent?.('message')?.catch?.(()=>{});setDraft('');setError('');pinned.current=true;await api.save(next);onAccepted?.();
    return {accepted:true,completed:!verifyVoiceChain,command:command.command,stages:{chat:true,translation:true,synthesis:false,playback:false},...(verifyVoiceChain?{error:'软件命令已执行；请使用普通对话测试语音链路。'}:{})};
   }
  }catch(error){if(!recorded&&!current()){rejectExternal('角色、设置或会话已变化，本条消息已取消。');return {accepted:false};}const message=friendlyError(error);setError(message);rejectExternal(message);return {accepted:false,completed:false,error:message};}
  finally{if(activeRequest.current===reservation){activeRequest.current=null;setBusy(false)}}
 }
 if(image&&(!visionProfile?.base||!visionProfile?.model||!visionProfile?.visionEnabled)){setApiInitialTask('vision');setModal('api');setError('请先为视觉识别选择支持图片的模型；黑板笔迹已保留。');return}if(!image&&effectiveChatMode!=='local'&&(!profile.base||!profile.model)){setModal('api');setError('请先选择 API 服务和可用模型。');rejectExternal('请在对话 API 设置中选择服务和模型；输入已保留。');return}if(!image&&effectiveChatMode==='local'&&(localStatus.modelInstalled===false||localStatus.runtimeAvailable===false)){setModal('local');setError('本地对话资源尚未准备好，请完成一键配置。');rejectExternal('本地对话资源尚未准备好，请完成一键配置；输入已保留。');return}
 if(requestId){
  const reservation={id:'companion-preflight',requestId,source:sref.current,stopEpoch:previewSequence.current};
  activeRequest.current=reservation;
  setBusy(true);
  let accepted=false,current=false;
  try{
   accepted=await api.companionChatAck({requestId,accepted:true});
   current=activeRequest.current===reservation&&sref.current===reservation.source&&reservation.source===s&&previewSequence.current===reservation.stopEpoch;
  }finally{
   if(activeRequest.current===reservation){activeRequest.current=null;setBusy(false);}
  }
  if(!accepted||!current){if(accepted)api.companionChatError?.('角色、设置或会话已变化，本条消息已取消。').catch(()=>{});return;}
 }
 const boardEpoch=boardContext.current.epoch,cid=conversation?.id||uid(),id=uid(),append=[{id:uid(),role:'user',content:effectiveText,...(effectiveImage?{image:effectiveImage}:{})},{id,role:'assistant',content:'',zh:'',ja:'',status:'streaming',translationStatus:'pending',replyMode:effectiveImage?'api':effectiveChatMode}];
 const skinId=conversationSkin(effectiveText,characterWardrobe(currentCharacter,models),{relationship:s.relationship,usedDates:s.usedDates},{enabled:s.conversationSkinSwitch!==false});
 const next={...s,...(skinId?{characters:s.characters.map(item=>item.id===s.activeCharacter?{...item,modelId:skinId}:item)}:{}),usedDates:recordUsedDate(s.usedDates,{type:'message'}).state,activeConversation:cid,conversations:conversation?s.conversations.map(c=>c.id===cid?{...c,messages:[...c.messages,...append]}:c):[{id:cid,characterId:s.activeCharacter,title:effectiveText.slice(0,24),messages:append},...s.conversations]};
 setS(next);api?.accountEvent?.('message')?.catch?.(()=>{});setBusy(true);if(!fromBlackboard){setDraft('');if(attachedPhoto)setComposerPhoto(null);}setError('');pinned.current=true;activeRequest.current={id,cid};stopSpeech();const voiceGeneration=previewSequence.current;Object.assign(activeRequest.current,{voiceStreaming:wantVoice,voiceGeneration,speechLanguage,speechText:''});if(wantVoice)playerRef.current.unlock().catch(()=>{});
 // Prepare the speech worker while the reply and translation are being made.
 // A stopped or replaced request may never create a late voice session.
 const voicePreparation=wantVoice?(async()=>{try{await saveVoice();await api.save(next);if(activeRequest.current?.id!==id||voiceGeneration!==previewSequence.current||(!verifyVoiceChain&&!voiceRef.current.enabled))return false;prepareSpeech(id);if(activeRequest.current?.speechText)speechRef.current.push(activeRequest.current.speechText);return true}catch(error){if(activeRequest.current?.id===id&&voiceGeneration===previewSequence.current)setSpeechState({phase:'error',error:friendlyError(error)});return false}})():Promise.resolve(false);
 let accepted=false;
 try{
  await api.save(next);accepted=true;onAccepted?.();const history=(conversation?.messages||[]).filter(m=>m.content&&m.status!=='error'&&m.source!=='avatar-touch').slice(-40).map(({role,content,zh})=>({role,content:zh||content}));
  const result=await api.send({id,mode:image?'api':effectiveChatMode,profileId:image?visionProfile.id:profile.id,...(effectiveImage?{image:effectiveImage}:{}),...(attachedPhoto?{photoAttachment:true}:{}),streamSpeech:wantVoice&&speechLanguage==='ja',messages:[...history,{role:'user',content:effectiveText}]});
  if(activeRequest.current?.id!==id)return {accepted};
   if(!result?.stopped&&boardContext.current.epoch===boardEpoch&&s.presentation?.scene==='classroom'&&sref.current.presentation?.scene==='classroom'&&sref.current.activeCharacter===s.activeCharacter&&sref.current.activeConversation===cid){
    if(result?.blackboard&&typeof result.blackboard.text==='string')blackboardRef.current?.setAssistantPoster(result.blackboard);
    if(result?.blackboardStatus==='missing')setError('角色未返回可显示的黑板内容，请重试。');
    else if(result?.blackboardStatus==='missing_art')setError('角色只返回了文字，没有返回黑板画，请重试。');
   }
  if(verifyVoiceChain&&!ttsEnabled)setSpeechState({phase:'error',error:'语音输出尚未分配可用服务，请在 API 管理的任务分配中选择。'});
  const bilingual=result?.bilingual,noTranslation=sref.current.translationMode==='none',speechText=speechLanguage==='zh'||noTranslation?bilingual?.zh:bilingual?.ja;
  stages.chat=!!bilingual?.zh&&!result?.stopped;stages.translation=noTranslation||(!!bilingual?.ja&&bilingual.translationStatus==='ready');mark(result?.stopped?'stopped':'done',bilingual?{...bilingual,content:bilingual.zh}:{});
  if(!result?.stopped){if(bilingual?.zh||bilingual?.ja)setAvatarReply({id,characterId:s.activeCharacter,text:bilingual.zh||bilingual.ja,performance:result?.performance||null});setS(current=>({...current,relationship:advanceRelationship(current.relationship,{type:'message',id,now:Date.now()})}));}
  if(!result?.stopped&&wantVoice&&voiceGeneration===previewSequence.current){
   if(speechText){const prepared=await voicePreparation;if(prepared&&activeRequest.current?.id===id&&voiceGeneration===previewSequence.current&&(verifyVoiceChain||voiceRef.current.enabled)&&speechRef.current.current?.id===id){const job=speechRef.current.current,streamed=activeRequest.current.speechText||'',prefix=(speechLanguage==='zh'?streamed.replace(/<(think|thinking|reasoning|analysis)>[\s\S]*?<\/\1>/gi,''):streamed).trimStart();if(!speechText.startsWith(prefix))throw Error('流式文本与最终文本不一致，已停止旧朗读，避免重复或混读。');speechRef.current.push(speechText.slice(prefix.length));speechRef.current.finish();const completion=await job.completion;stages.synthesis=completion.synthesized===true;stages.playback=completion.completed===true;if(!noTranslation&&bilingual.translationStatus==='error'&&voiceGeneration===previewSequence.current)setSpeechState({phase:'error',error:speechLanguage==='zh'?'日文翻译未完成；中文朗读已结束。':'逐句翻译中断；已成功生成的片段播放结束，中文回复保留。',metrics:completion.metrics});}}
   else{stopSpeech();setSpeechState({phase:'error',error:'可朗读的原文尚未准备好，已保留文字回复，暂不朗读。'});}
  }else if(speechRef.current.current?.id===id)stopSpeech();
  return {accepted,completed:Object.values(stages).every(Boolean),stages,error:Object.values(stages).every(Boolean)?'':!ttsEnabled?'语音输出尚未分配可用服务。':'部分环节尚未完成，请检查语音和翻译状态。'};
 }catch(e){stopSpeech();const message=friendlyError(e,'回复没有完成，请检查模型设置。');setError(message);if(requestId)api?.companionChatError?.(message).catch(()=>{});mark('error');return {accepted,completed:false,stages,error:message};}finally{if(activeRequest.current?.id===id){activeRequest.current=null;setBusy(false)}}
 function mark(status,extra={}){setS(p=>({...p,conversations:p.conversations.map(c=>c.id===cid?{...c,messages:c.messages.map(m=>m.id===id?{...m,...extra,status}:m)}:c)}))}
}
sendRef.current=send;
async function closeChoice(mode,options={}){setClosing(true);setCloseOpen(false);const visual=updateCloseVisual(true);try{await api?.save(sref.current);if((mode==='model'||mode==='both')&&api?.reportAvatarRect){const rect=avatarRectRef.current?.();if(rect)await api.reportAvatarRect(rect);}await api?.closeChoice(mode,options)}catch(e){if(closeVisualEpoch.current===visual)updateCloseVisual(false);setError(e.message)}finally{setClosing(false);if(closeVisualEpoch.current===visual)updateCloseVisual(false)}}
async function openMotionEditor(){try{await api.openMotionEditor(characterFor(sref.current)?.modelId)}catch(error){const message=friendlyError(error);if(modal)setNotice(message);else setError(message)}}

function exportMemory(){const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,memory:s.memory},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='yukino-memory.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function restoreCloudMemory(text){setS(current=>({...current,memory:text,characters:current.characters.map(item=>item.id===current.activeCharacter?{...item,memory:text}:item)}))}
const sidebarCollapsed=s.collapsed||Boolean(modal);
// Scene presentation is derived, never persisted over the user's theme/wallpaper.
const cityNight=citySceneActive&&(daylightHour?.kind==='solar'?daylightHour.elevation<-3:daylightHour<6||daylightHour>=19);
const appearance=themeVariables(s.accent,themeBackground(s.background,s.themeMode,systemDark,cityNight)),cityDark=citySceneActive&&appearance['--scheme']==='dark';
return <SceneClimateContext.Provider value={sceneClimate}><div inert={sceneGallery?true:undefined} aria-hidden={sceneGallery?true:undefined} className={'app '+((citySceneActive||wallpaperSettings.enabled)?'scene-spread ':'')+(citySceneActive?'scene-city ':'')+(cityDark?'scene-city-night ':'')+(sidebarCollapsed?'collapsed ':'')+(modal?'settings-open ':'')+(reducedMotion?'reduce ':'')+(closeVisual?'is-closing':'')} style={{...appearance,display:sceneGallery?'none':undefined,'--avatar-width':clampCharacterWidth(s.width,contentWidth,layoutGap)+'px'}}>
<GlassFilters/>{!sceneGallery&&<SceneBackdrop view={sceneView} importedScenes={importedScenes} rendererRef={backdropRenderer} motionEnabled={sceneMotion} onCurrentWallpaper={setCurrentWallpaperId} onSunlight={setSceneSunlight} selectionRevision={wallpaperSelectionRevision} wallpaper={wallpaperSettings} timeOfDay={daylightHour} weather={sceneClimate.weather} scene={s.presentation?.scene} enabled={sceneAvailable} confined={!citySceneActive} reducedMotion={reducedMotion} sceneToon={presentationConfig(s.presentation).sceneToon}/>}<aside className="sidebar"><div className="brand"><div className="brand-mark"><img src="./yukino-icon.png" alt=""/></div>{!sidebarCollapsed&&<div><strong>Yukino</strong><small>桌面对话与角色管理</small></div>}<IconButton title={modal?'返回对话':'收起或展开侧边栏'} onClick={()=>modal?setModal(null):patch({collapsed:!s.collapsed})}><PanelLeft size={18}/></IconButton></div>
<button className="new-chat" aria-label="开启新对话" onClick={()=>{setModal(null);newChat()}} disabled={busy}><Plus size={19}/>{!sidebarCollapsed&&'开启新对话'}</button>
{!sidebarCollapsed&&<><div className="search"><Search size={15}/><input aria-label="搜索角色或对话" placeholder="搜索角色或对话" value={query} onChange={e=>setQuery(e.target.value)}/><kbd>⌕</kbd></div><div className="section-label">联系人 <span>{s.characters.length.toString().padStart(2,'0')}</span></div></>}
<ContactsSidebar characters={s.characters} conversations={s.conversations} models={models} activeCharacter={s.activeCharacter} activeConversation={s.activeConversation} collapsed={sidebarCollapsed} query={query} busy={busy} handbookCounts={handbookCounts} onOpenHandbook={id=>openHandbook(id)} onCharacter={id=>{setModal(null);if(id!==s.activeCharacter)switchCharacter(id)}} onConversation={(...args)=>{setModal(null);openContactConversation(...args)}} onDelete={deleteContactConversation}/>
<div className="sidebar-bottom">
{api?.openMotionEditor&&<button type="button" aria-label="动作编辑器" title="打开动作编辑器" onClick={openMotionEditor}><Clapperboard size={18}/>{!sidebarCollapsed&&<><span>动作编辑器</span><ArrowUpRight size={14}/></>}</button>}
<button aria-label="访问官网" onClick={()=>void openOfficialWebsite()}><Globe size={18}/>{!sidebarCollapsed&&<><span>访问官网</span><ArrowUpRight size={14}/></>}</button><div className="account"><button className="user-avatar" aria-label="账号与进度" onClick={()=>setModal('account')}><i className={'account-user-dot '+(account?.mode==='account'?'account':'guest')}></i>{account?.mode==='account'?nicknameInitial(account.profile?.nickname):'你'}</button>{!sidebarCollapsed&&<div><strong>{account?.mode==='account'?(account.profile?.nickname||'旅人'):'游客模式'}</strong><small>{accountStatus(account).label}</small></div>}<IconButton title="设置" onClick={()=>{setModal('general');setNotice('')}}><Settings size={18}/></IconButton></div></div></aside>
<div className="workspace"><header className="titlebar"><div className="drag"><Select className="character-switcher" aria-label="切换当前角色" disabled={busy} value={s.activeCharacter} onChange={event=>event.target.value==='__new__'?openCharacterCreation():switchCharacter(event.target.value)}>{s.characters.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}<option value="__new__">＋ 新建角色</option></Select><button type="button" className={'handbook-trigger-pill'+(handbookUnread[s.activeCharacter]?' has-new':'')} title={`翻阅${currentCharacter.name}的专属手账`} aria-label={`打开${currentCharacter.name}的专属手账`} onClick={()=>openHandbook(s.activeCharacter)}><BookOpen size={14}/><span>手账</span>{(handbookCounts[s.activeCharacter]>0)&&<span className="hb-pill-count">{handbookCounts[s.activeCharacter]}</span>}</button><span className="header-divider"/><span className="muted">{modal?'设置':conversation?'对话中':'新对话'}</span></div>{!modal&&<><div className="chat-source-switch segmented" role="group" aria-label="对话来源"><button type="button" disabled={busy} aria-pressed={effectiveChatMode==='local'} className={effectiveChatMode==='local'?'active':''} onClick={()=>patch({chatMode:'local'})}><Monitor size={13}/><span>本地</span></button><button type="button" disabled={busy} aria-pressed={effectiveChatMode==='api'} className={effectiveChatMode==='api'?'active':''} onClick={()=>patch({chatMode:'api'})}><Globe size={13}/><span>API</span></button></div><button className="model-pill" onClick={()=>setModal(effectiveChatMode==='local'?'local':'api')}><span className={'dot '+((effectiveChatMode==='local'?localStatus.ready:profile.model)?'active':'')}/><span>{effectiveChatMode==='local'?(localStatus.phase==='loading'?'正在加载本地雪乃':localStatus.modelInstalled===false?'准备本地雪乃':'雪乃 · 本地对话'):profile.model||'选择 API 模型'}</span><ChevronRight size={13}/></button><SceneQuickMenu importedScenes={importedScenes} scene={s.presentation?.scene} onScene={selectScene} overviewEnabled={citySceneActive} motionEnabled={sceneMotion} onMotion={changeSceneMotion} onOverview={()=>backdropRenderer.current?.showOverview()} onReturn={()=>backdropRenderer.current?.releaseOverview()}/></>}<UpdateNotice api={api}/><div className="window-actions"><IconButton title="最小化" onClick={()=>api?.window('minimize')}><Minus size={15}/></IconButton><IconButton title="最大化或还原" onClick={()=>api?.window('maximize')}><Square size={12}/></IconButton><IconButton title="关闭聊天窗口" onClick={()=>{if(!api){setCloseOpen(true);return}const visual=updateCloseVisual(true);Promise.resolve(ready&&api.save?api.save(sref.current):null).catch(()=>{}).then(()=>api.window('close')).catch(error=>{if(closeVisualEpoch.current===visual)updateCloseVisual(false);setError(error.message)})}}><X size={17}/></IconButton></div></header>
<PreviewNotice desktop={Boolean(api)}/>
<BlackboardOverlay rendererRef={backdropRenderer} controllerRef={blackboardRef} onIdle={snapshot=>submitBlackboard(snapshot,{idle:true})} scopeKey={s.activeCharacter+':'+(s.activeConversation||'')} enabled={!modal&&!sceneGallery&&!setupOpen&&!voiceWizardOpen&&!visionOpen&&!closeOpen&&!confirmation&&s.presentation?.scene==='classroom'&&citySceneActive}/>
<main ref={mainRef} hidden={Boolean(modal)} inert={modal?true:undefined} aria-label="对话工作区" className={'main '+((handoffSide??s.side)==='right'?'avatar-right':'')+(!s.showAvatar?' no-avatar':'')}>
{s.showAvatar&&<CharacterPanel importedScenes={importedScenes} active={!modal&&!sceneGallery} sceneStage={false} sceneWeather={sceneClimate.weather} sunlight={sceneSunlight} side={handoffSide??s.side} width={clampCharacterWidth(s.width,contentWidth,layoutGap)} onChange={patchPanel} onInteractionSweep={sweepBlackboard} onSettings={()=>setModal('avatar')} character={currentCharacter} models={models} outfits={characterWardrobe(currentCharacter,models)} relationship={s.relationship} usedDates={s.usedDates} onModelChange={updateModel} onSkinPreviewChange={enabled=>setS(current=>({...current,relationship:{...current.relationship,skinPreviewEnabled:enabled}}))} activity={speechState.phase==='playing'?'speaking':busy?'thinking':'idle'} touchEnabled={s.avatarTouchEnabled!==false&&!companions.preferences?.interactionPaused} onAvatarTouch={event=>touchHandler.current?.(event)} onBeretPenalty={event=>{if(event?.id)setS(current=>({...current,relationship:advanceRelationship(current.relationship,{type:'touch-boundary',id:event.id})}))}} touchFeedback={avatarTouchFeedback} expressionReply={avatarReply?.characterId===currentCharacter.id?avatarReply:null} audioPlayer={playerRef.current} containerRef={mainRef} avatarRectRef={avatarRectRef} presentation={s.presentation} onPresentationChange={value=>patch({presentation:value})} reducedMotion={reducedMotion} daylightHour={daylightHour}/>}
<section className="chat"><div className="chat-toolbar"><span>与你的对话</span><LanguageSwitch value={s.bubbleLanguage} onChange={v=>patch({bubbleLanguage:v})}/></div><div className="chat-scroll" ref={scroll} onScroll={e=>{const el=e.currentTarget;pinned.current=el.scrollHeight-el.scrollTop-el.clientHeight<90}}><div className="messages">{messages.map(m=><article key={m.id} className={'message '+m.role}>{m.role==='assistant'&&<div className="message-avatar"><ContactAvatar character={currentCharacter} models={models}/></div>}<div className={'message-body'+(m.role==='assistant'&&(m.content||m.zh||m.ja||m.status==='streaming')?' local-reply-body':'')}>{m.role==='assistant'&&<strong className="speaker">{currentCharacter.name}</strong>}<BilingualBubble message={m} language={m.bubbleLanguage||s.bubbleLanguage} animate={replyEntranceIds.current.has(m.id)} reducedMotion={reducedMotion} onEntranceStart={()=>replyEntranceIds.current.delete(m.id)} onReveal={()=>{if(!citySceneActive&&pinned.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight}}/>{m.role==='assistant'&&<div className="message-meta"><span>{m.status==='error'?'回复失败':m.status==='stopped'?'已停止':m.translationStatus==='error'?'日文翻译未完成':''}</span>{m.content&&<><IconButton title="复制当前显示的回复" onClick={()=>copyReply(m)}><Copy size={14}/></IconButton>{m.status!=='streaming'&&<IconButton disabled={busy} title={effectiveSpeechLanguage(s)==='zh'?'用中文朗读这条回复':m.ja?'用日语朗读这条回复':'翻译成日语并朗读'} onClick={()=>previewSpeech(m)}><AudioLines size={15}/></IconButton>}{!m.ja&&m.status!=='streaming'&&<button className="text-link" disabled={busy||speechState.phase==='translating'} onClick={()=>previewSpeech({...m,silent:true})}>补译日文</button>}<Select aria-label="这条回复的显示语言" value={m.bubbleLanguage||''} onChange={e=>setS(prev=>({...prev,conversations:prev.conversations.map(c=>({...c,messages:c.messages.map(item=>item.id===m.id?{...item,bubbleLanguage:e.target.value}:item)}))}))}><option value="">跟随全局</option><option value="zh">中文</option><option value="ja">日本語</option><option value="both">双语</option></Select></>}</div>}{m.translationError&&<p className="translation-error">{friendlyError(m.translationError,'日文暂未准备好。')} <button className="text-link" onClick={()=>setModal('translation')}>检查翻译设置</button></p>}</div></article>)}</div></div>
<div className="composer-wrap">{speechState.phase==='playing'&&speechState.segmentText&&<p className="speech-current-segment" aria-label="当前实际播放字幕"><mark>{speechState.segmentText}</mark></p>}<div className="speech-bar" aria-live="polite"><span>{speechState.phase==='error'?friendlyError(speechState.error,'语音尚未准备好。'):speechState.phase==='translating'?'正在准备日文…':(!['idle','error'].includes(speechState.phase)||voice.enabled)?`${effectiveSpeechLanguage(s)==='zh'?'中文':'日语'}朗读 · ${phaseNames[speechState.phase]||'待机'}`:'自动朗读关闭'}</span>{speechState.phase==='error'&&<button className="text-link" onClick={()=>setModal(voiceSetupNeeded(speechState.error)?'voice':'translation')}>{voiceSetupNeeded(speechState.error)?'配置语音':'检查翻译与语音'}</button>}{!['idle','error'].includes(speechState.phase)&&<button className="text-link" onClick={stopSpeech}>停止朗读</button>}</div>{error&&<div className="error" role="alert"><span>{friendlyError(error)}</span><IconButton title="关闭提示" onClick={()=>setError('')}><X size={14}/></IconButton></div>}{composerPhoto&&<div className="composer-photo-strip"><img src={composerPhoto.dataUrl} alt="已附照片"/><span>已附纪念照片 · 发送后角色可将其写入专属手账插页</span><IconButton title="移除照片" onClick={()=>setComposerPhoto(null)}><X size={14}/></IconButton></div>}<div className="composer"><textarea aria-label="消息" placeholder={`与${currentCharacter.name}对话…`} value={draft} maxLength={24000} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}/><VoiceInputControl variant="composer" api={api} disabled={Boolean(modal)||setupOpen||voiceWizardOpen||visionOpen||closeOpen||Boolean(confirmation)||Boolean(handbookCharacterId)} settings={s.voiceInput||{}} onStatus={value=>{if(value.phase==='connecting')void interruptConversation();}} onPartial={()=>{}} onFinal={text=>{if(s.voiceInput?.autoSubmit===false)setDraft(text)}} onSubmit={async text=>{await pendingVoiceStop.current;return sendRef.current(text,{fromVoice:true});}} onInterrupt={interruptConversation} tools={<>{api?.handbookPickPhoto&&<IconButton title="附上照片并请角色记入手账" onClick={pickComposerPhoto}><ImagePlus size={18}/></IconButton>}<IconButton title="选择屏幕或摄像头预览" onClick={()=>setVisionOpen(true)}><Eye size={18}/></IconButton><IconButton title="语音输出设置" onClick={()=>setModal('voice')}><AudioLines size={18}/></IconButton><span className="composer-label">中日双语</span></>} trailing={<button className="send" title={busy?'停止回复':'发送消息'} aria-label={busy?'停止回复':'发送消息'} disabled={!busy&&((!draft.trim()&&!composerPhoto)||!ready)} onClick={()=>{if(busy){stopSpeech();api?.stop()}else send()}}>{busy?<Square size={15} fill="currentColor"/>:<ArrowUp size={20}/>}</button>}/></div><div className="composer-note"><span>{effectiveChatMode==='local'?'本地生成 · 对话保存在本机':'API 对话 · 历史保存在本机'}</span><span>Shift + Enter 换行</span></div></div></section></main>
{modal&&<SettingsShell page={modal} resourceNotice={<ResourceReadinessNotice api={api} onOpenSetup={openSetup}/>} icons={settingsIcons} onBack={()=>setModal(null)} onNavigate={id=>{if(id==='api')setApiInitialTask('');setModal(id);setNotice('')}}>
{modal==='general'&&<>
  <section className="settings-section"><h3>本机资料</h3><label className="row settings-name-row"><div><strong>显示名称</strong><small>只保存在本机，可随时修改。</small></div><input aria-label="显示名称" maxLength={60} value={s.localDisplayName||''} placeholder="本地用户" onChange={event=>patch({localDisplayName:event.target.value})}/></label></section>
  <section className="settings-section"><h3>陪伴记录</h3><UsageSummary usage={companions.usage}/></section>
  <section className="settings-section settings-help"><div><h3>使用帮助</h3><p>访问官网首页，查看公告与使用帮助。</p></div><button type="button" className="secondary" disabled={!api?.openCommunity} title={!api?.openCommunity?'请在桌面版访问官网':undefined} onClick={()=>void openOfficialWebsite()}>访问官网 <ArrowUpRight size={15}/></button></section>
  {notice&&<p className="notice" role="status">{notice}</p>}
</>}
{modal==='characters'&&<>{currentCharacter.id==='yukino'&&<label className="field">雪乃形象<Select aria-label="角色设置中的雪乃形象" value={avatarRendererFor(s.presentation,currentCharacter.id)} onChange={event=>patch({presentation:{...s.presentation,avatarRenderer:event.target.value}})}><option value="3d">3D形象</option><option value="live2d">2D形象</option></Select><small>聊天和桌面人物窗共用此选择，切回 3D 会恢复原来的服装。</small></label>}<CharacterSettings key={loadedProfile} cloudProfile={cloudProfile} onBackup={backupCharacter} onRestore={restoreCharacters} api={api} importedScenes={importedScenes} createRequest={characterCreateRequest} characters={s.characters} current={currentCharacter} models={models} wardrobeModels={characterWardrobe(currentCharacter,models)} voices={characterVoices} draftConfigs={management.configs.filter(item=>(item.capabilities||[]).includes('chat'))} cloneConfigs={management.configs.filter(item=>item.providerId==='dashscope-tts')} onPrepareDraft={()=>api.save(sref.current)} onCloneCreated={result=>setS(current=>{const next=managementFrom(current);return {...current,apiManagement:{...next,configs:[...next.configs.filter(item=>item.id!==result.config.id),result.config]}}})} relationship={s.relationship} usedDates={s.usedDates} busy={busy} onSelect={switchCharacter} onModelChange={updateModel} onSkinPreviewChange={enabled=>setS(current=>({...current,relationship:{...current.relationship,skinPreviewEnabled:enabled}}))} onVoiceLanguageChange={updateVoiceLanguage} onDefaultSceneChange={changeCharacterDefaultScene} onCreate={addCharacter}/></>}
{modal==='desktop-companion'&&<><label className="row"><div><strong>雪乃触摸互动</strong><small>轻点头顶可以互动；反复点脸或靠近肩边，雪乃会请你留一点空间。</small></div><input type="checkbox" role="switch" aria-label="雪乃触摸互动" checked={s.avatarTouchEnabled!==false} onChange={event=>patch({avatarTouchEnabled:event.target.checked})}/></label><label className="row"><div><strong>对话切换服装</strong><small>七套基础服装全部解锁且可用后，明确说「换上」服装名称才会切换；回复内容不会触发。</small></div><input type="checkbox" checked={s.conversationSkinSwitch!==false} onChange={event=>patch({conversationSkinSwitch:event.target.checked})}/></label><section className="settings-section"><h3>人物展示与桌宠</h3><p className="intro">调整聊天中的人物区域，或选择留在桌面的陪伴窗口。</p><div className="row"><div><strong>显示人物区域</strong><small>关闭后，聊天使用全部可用空间</small></div><input aria-label="显示人物区域" type="checkbox" role="switch" checked={s.showAvatar} onChange={e=>patch({showAvatar:e.target.checked})}/></div><div className="row"><strong>人物位置</strong><div className="segmented">{[['left','左侧'],['right','右侧']].map(([v,t])=><button className={(handoffSide??s.side)===v?'active':''} key={v} onClick={()=>patchPanel({side:v})}>{t}</button>)}</div></div><label className="field">人物区域宽度 · {clampCharacterWidth(s.width,contentWidth,layoutGap)}px<input type="range" min="168" max={clampCharacterWidth(460,contentWidth,layoutGap)} value={clampCharacterWidth(s.width,contentWidth,layoutGap)} onChange={e=>patchPanel({width:Number(e.target.value)})}/></label><p className="hint">也可以拖动人物区域顶部，在左右两边吸附；拖动靠近聊天一侧的边缘调整宽度。聊天与气泡会随可用空间自动重排。</p></section><CompanionSettings api={api} state={companions} onChange={setCompanions} section="display"/></>}
{modal==='appearance'&&<><p className="intro">调整主题颜色与界面动态效果。</p><div className="theme-preview"><img src="./yukino-icon.png" alt=""/><div><strong>主题预览</strong><span>主题更改即时生效，自动保存。</span></div></div><label className="field">界面主题<Select aria-label="界面主题" value={s.themeMode||((themeVariables(s.accent,s.background)['--scheme']==='dark')?'dark':'light')} onChange={event=>patch({themeMode:event.target.value})}><option value="light">浅色</option><option value="dark">深色</option><option value="system">跟随系统</option></Select><small>调整文字、按钮和面板，适用于壁纸与三维背景；不会改变场景时间。</small></label><ColorPicker label="强调色" description="按钮、选中状态与人物光晕" value={s.accent} onChange={value=>patch({accent:value})}/><ColorPicker label="背景色" description="整个空间的底色" value={s.background} onChange={value=>patch({background:value,themeMode:themeVariables(s.accent,value)['--scheme']})}/><div className="swatches">{[['#477fd1','#f1f6fc','晴空'],['#638a79','#f1f6f2','薄荷'],['#8a75af','#f5f2f8','暮紫'],['#9b7a65','#f8f4ee','暖砂']].map(([accent,background,label])=><button key={label} aria-pressed={s.accent===accent&&s.background===background} onClick={()=>patch({accent,background,themeMode:'light'})}><i style={{background:accent}}/>{label}{s.accent===accent&&s.background===background&&<Check size={12}/>}</button>)}</div><label className="row"><div><strong>减少动态效果</strong><small>关闭界面过渡与装饰动画</small></div><input type="checkbox" role="switch" checked={s.reduce} onChange={e=>patch({reduce:e.target.checked})}/></label><button className="secondary" onClick={()=>patchPanel({accent:defaults.accent,background:defaults.background,themeMode:'light',width:290,side:defaults.side,collapsed:false})}>恢复默认外观</button><AvatarPresentationSettings value={s.presentation} importedScenes={importedScenes} onScene={selectScene} onSceneView={changeSceneView} onImportScene={importScene} onRemoveScene={confirmSceneRemoval} sceneLibraryStatus={sceneLibraryStatus} timeOfDay={daylightHour} weather={sceneClimate.weather} reducedMotion={reducedMotion} onChange={value=>patch({presentation:value})} currentWallpaperId={currentWallpaperId} onWallpaperSelect={()=>setWallpaperSelectionRevision(revision=>revision+1)} onOpenGallery={scene=>{setNotice('');setSceneGallery({scene,returnFocus:document.activeElement})}}/>{notice&&<p className="notice" role="status">{notice}</p>}</>}
{modal==='api'&&visionReturn&&<button type="button" className="secondary" onClick={()=>{setVisionReturn(false);setModal(null);setVisionOpen(true)}}>返回屏幕识别</button>}
{modal==='api'&&<ApiManagementSettings embedded api={api} state={s} onChange={patch} keyIds={keys} onKeyIds={setKeys} busy={busy} initialTask={apiInitialTask} onOpenSpeech={()=>setModal('speech-input')}/>}
{modal==='vision'&&<div className="vision-settings-page"><div className="pet-settings-card"><h4>观察状态</h4><p role="status">{companions.visionActive?'正在观察':'未开启观察'}</p><div className="button-row"><button className="primary" onClick={()=>setVisionOpen(true)}>选择来源并预览</button><button className="secondary" disabled={!companions.visionActive} onClick={()=>api.companionAction('vision-stop').then(setCompanions).catch(error=>setError(error.message))}>停止全部观察</button></div></div><p className="hint">先在 API 管理中为视觉任务分配支持图片输入的配置；只有确认发送后，画面才交给所选服务。</p><button className="secondary" onClick={()=>{setApiInitialTask('vision');setModal('api')}}>配置视觉 API</button></div>}
{['voice','voice-resources','voice-advanced'].includes(modal)&&<><VoiceSettings page={modal==='voice'?'playback':modal==='voice-resources'?'resources':'advanced'} onOpenAdvanced={()=>setModal('voice-advanced')} api={api} config={voice} onChange={editVoice} onRemote={acceptVoice} onSave={saveVoice} status={voiceStatus} playbackStatus={speechState} onOpenSetup={()=>openSetup()} onPreview={previewSpeech} onStop={stopSpeech} output={{value:voiceOutputValue,effectiveValue:effectiveVoiceRoute(s),speechLanguage:effectiveSpeechLanguage(s),characterOverride:Boolean(currentCharacter.voiceId),cloud:voiceOutputConfigs}} onOutputChange={setVoiceOutput}/></>}
{modal==='translation'&&<><div className="row"><strong>默认气泡语言</strong><LanguageSwitch value={s.bubbleLanguage} onChange={v=>patch({bubbleLanguage:v})}/></div><TranslationSettings api={api} status={translationStatus} onStatus={setTranslationStatus} onOpenSetup={()=>openSetup()} mode={translationMode} onModeChange={setTranslationMode}/></>}
{modal==='local'&&<><button type="button" className="setup-entry" onClick={()=>openSetup()}><Download size={17}/><span><strong>资源安装与运行环境</strong><small>检查保存目录、缺失文件和下载进度</small></span><ChevronRight size={16}/></button><LocalModelSettings api={api} chatMode={s.chatMode} onModeChange={value=>patch({chatMode:value})} onOpenSetup={()=>openSetup()} onError={value=>setError(friendlyError(value))}/></>}
{modal==='conversation'&&<>
  <section className="settings-section"><h3>聊天方式</h3><p className="intro">使用自己的 API，或在本机运行文字模型。切换不会删除聊天记录。</p><div className="row"><div><strong>当前来源</strong><small>{effectiveChatMode==='api'?'通过已配置的服务生成回复':'通过本机的文字模型生成回复'}</small></div><div className="segmented" role="group" aria-label="设置中的聊天来源">{[['api','API 服务'],['local','本地模型']].map(([mode,label])=><button type="button" key={mode} disabled={busy} aria-pressed={effectiveChatMode===mode} className={effectiveChatMode===mode?'active':''} onClick={()=>patch({chatMode:mode})}>{label}</button>)}</div></div><div className="button-row"><button type="button" className="secondary" onClick={()=>{setApiInitialTask('chat');setModal(effectiveChatMode==='api'?'api':'local')}}>{effectiveChatMode==='api'?'配置聊天 API':'管理本地模型'}<ChevronRight size={15}/></button></div></section>
  <CompanionSettings api={api} state={companions} onChange={setCompanions} section="proactive"/>
</>}
{modal==='persona'&&<><p className="intro">完整角色规范随桌面版提供，本地对话与 API 对话共用。当前角色的人设与记忆会用于后续回复。</p><label className="row"><div><strong>使用内置雪乃角色规范</strong><small>{currentCharacter.builtin?'关闭后保留补充设定与已启用记忆':'自定义角色使用下方设定，不加载内置角色规范'}</small></div><input type="checkbox" role="switch" checked={currentCharacter.builtin&&s.personaEnabled} disabled={busy||!currentCharacter.builtin} onChange={e=>patch({personaEnabled:e.target.checked})}/></label><label className="field">提示词档位<Select aria-label="提示词档位" disabled={busy} value={s.personaPromptMode} onChange={e=>patch({personaPromptMode:e.target.value})}><option value="detailed">详细 · 完整人格运行规范</option><option value="compact">精简 · 保留完整人格要点</option></Select><small>{ownLocalModel?'当前本机 oregairu-small 会自动使用精简档，以保留对话空间。':'详细档适合较长上下文的 API；不同模型的遵循能力有所差异。'}</small></label><label className="field">追加角色设定<textarea rows="5" maxLength={12000} placeholder="补充称呼、偏好的交流方式等；留空使用内置规范。" value={s.persona} disabled={busy} onChange={e=>patch({persona:e.target.value})}/><small>{ownLocalModel||s.personaPromptMode==='compact'?'精简档：补充最多 500 字符，启用的记忆最多 700 字符。':'详细档：补充最多 6000 字符，启用的记忆最多 12000 字符。'} 旧设定保留在这里；过长时会提示，不会静默裁掉人格。</small></label><div className="button-row"><button className="secondary" disabled={busy} onClick={()=>patch({personaEnabled:currentCharacter.builtin,personaPromptMode:'detailed',persona:''})}>恢复默认角色设置</button><button className="secondary" disabled={busy||!api} onClick={async()=>{try{await api.save(sref.current);const info=await api.characterPreview();setNotice(`当前系统提示词：${info.characters} 字符 · ${info.mode==='compact'?'精简档':'详细档'}${info.local?'（本机自动选择）':''} · ${info.enabled?'完整雪乃人格':'内置角色已关闭'}`)}catch(e){setNotice(e.message)}}}>检查实际提示词</button><button className="secondary" disabled={readingCharacter||!api} onClick={async()=>{setReadingCharacter(true);try{const result=await api.characterDocument();setCharacterText(result.text)}catch(e){setNotice(e.message)}finally{setReadingCharacter(false)}}}>{readingCharacter?'正在读取…':'查看完整角色设定'}</button></div>{characterText&&<details className="persona-document" open><summary>完整角色规范 · {character.version}</summary><p className="hint">此处查看完整角色档案。实际对话使用详细运行规范或精简规范，均保留同一个完整人格。</p><pre>{characterText}</pre></details>}{notice&&<p className="notice">{notice}</p>}<p className="hint">角色设置变更影响后续回复，不改写已保存的聊天，也不会自动把你设定成恋人或原作人物。角色规范是提示词约束，不能保证所有 API 的表现完全一致。</p></>}
{modal==='memory'&&<><p className="intro">记录你希望她记住的事。云端对话完成后会尝试提取用户明确说过的长期信息并保存在本机；提取会额外调用当前聊天 API。</p><label className="row"><div><strong>自动记录记忆</strong><small>从云端对话提取；可在下方查看和编辑。</small></div><input type="checkbox" role="switch" checked={s.autoMemory!==false} onChange={e=>patch({autoMemory:e.target.checked})}/></label><label className="row"><strong>在对话中使用这些记忆</strong><input type="checkbox" role="switch" checked={s.useMemory} onChange={e=>patch({useMemory:e.target.checked})}/></label><label className="field">我的记忆<textarea rows="9" maxLength={12000} placeholder="例如：我喜欢蓝色，正在学习 NLP。" value={s.memory} onChange={e=>patch({memory:e.target.value})}/><small>开启后，内容会提供给当前选用的本地模型或 API 服务。</small></label><div className="button-row"><button className="secondary" onClick={exportMemory}><Download size={15}/>导出</button><label className="secondary file-button" role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.currentTarget.querySelector('input')?.click()}}}><Upload size={15}/>导入<input type="file" accept=".json" onChange={async e=>{try{const file=e.target.files?.[0];if(!file)return;if(file.size>50000)throw Error('文件过大');const j=JSON.parse(await file.text());if(typeof j.memory!=='string'||j.memory.length>12000)throw Error('无效记忆格式');setConfirmation({title:'导入个人记忆？',description:'导入的内容将替换当前手动记忆。你可以先导出一份现有记忆。',confirmLabel:'替换并导入',onConfirm:()=>{patch({memory:j.memory});setConfirmation(null);setNotice('个人记忆已导入。')}});e.target.value=''}catch(e){setNotice(e.message)}}}/></label><button className="text-link" onClick={()=>setConfirmation({title:'清空个人记忆？',description:'个人记忆将被清空，已保存的聊天会保留。此操作无法撤销。',confirmLabel:'清空记忆',destructive:true,onConfirm:()=>{patch({memory:''});setConfirmation(null)}})}>清空</button></div><CloudMemoryPanel api={api} account={account} character={currentCharacter} memory={s.memory||currentCharacter.memory||''} conversation={conversation} onRestore={restoreCloudMemory} onNotice={setNotice}/>{notice&&<p className="notice" role="status">{notice}</p>}</>}
{modal==='relationship'&&<RelationshipSettings value={s.relationship} onCheckin={()=>{setS(current=>({...current,usedDates:recordUsedDate(current.usedDates,{type:'checkin'}).state,relationship:advanceRelationship(current.relationship,{type:'checkin',id:uid(),now:Date.now()})}));if(account?.mode==='account')api?.accountCheckin?.().then(result=>{if(result?.ok)setAccount(result.state);else setNotice(result?.error?.message||'云端签到未完成，本地进度已保留。')}).catch(()=>{})}}/>}
{modal==='character-guide'&&<CustomCharacterGuide api={api} onNavigate={setModal}/>}
{modal==='model-import'&&<><button type="button" className="secondary" onClick={()=>setModal('character-guide')}>查看自定义角色教程</button><ModelImportSettings api={api} characterId={currentCharacter.id} characterName={currentCharacter.name} onOpenMotionEditor={openMotionEditor} onImported={(entry,characterId)=>{setModels(previous=>[...previous.filter(item=>item.id!==entry.id),entry]);setS(current=>({...current,characters:current.characters.map(item=>item.id===characterId?rememberCharacterModel(item,entry.id):item)}));refreshModels()}}/></>}
{modal==='diagnostics'&&<CapabilitySummary api={api}/>}
{modal==='advanced'&&<div className="settings-shortcuts">{[
  ['local','本地模型与资源','保存目录、文件准备和下载进度'],
  ['voice-advanced','语音环境与诊断','设备、路径与推理参数'],
  ['model-import','导入人物模型','使用自己的 GLB 或 VRM 模型'],
  ['diagnostics','能力检查','区分文件准备与真实功能验证'],
].map(([id,title,description])=><button type="button" key={id} onClick={()=>setModal(id)}><span><strong>{title}</strong><small>{description}</small></span><ChevronRight size={16}/></button>)}</div>}
{modal==='speech-input'&&<VoiceInputSettings embedded api={api} value={s.voiceInput||{}} onChange={value=>patch({voiceInput:value})} onOpenApiManagement={()=>{setApiInitialTask('asr');setModal('api')}} onOpenWizard={()=>setVoiceWizardOpen(true)}/> }

{modal==='account'&&<AccountCenter api={api} account={account} onAccount={value=>setAccount(value)} onOpenGate={()=>setAccountGate(true)}/>}
</SettingsShell>}
</div>
{setupOpen&&<SetupWizard api={api} initialFeatures={setupFeatures} status={setupStatus} onStatus={acceptSetupStatus} onClose={dismissSetup} onFinished={setupFinished}/>}
{voiceWizardOpen&&!setupOpen&&<VoiceChatWizard api={api} state={s} onChange={patch} keyIds={keys} onKeyIds={setKeys} voice={voice} voiceStatus={voiceStatus} playbackStatus={speechState} onVoiceChange={editVoice} onVoiceSave={saveVoice} onPreview={previewSpeech} onStop={()=>{stopSpeech();api?.asrStop?.({}).catch(()=>{});}} onSend={send} onClose={()=>setVoiceWizardOpen(false)} onStartVoice={()=>{setModal(null);setTimeout(()=>document.querySelector('.voice-mic')?.focus(),0);}} renderApi={task=><ApiManagementSettings api={api} state={s} onChange={patch} keyIds={keys} onKeyIds={setKeys} busy={busy} initialTask={task}/>} renderVoice={()=><VoiceSettings page="playback" onOpenResources={()=>{setVoiceWizardOpen(false);setModal('voice-resources')}} onOpenAdvanced={()=>{setVoiceWizardOpen(false);setModal('voice-advanced')}} api={api} config={voice} onChange={editVoice} onRemote={acceptVoice} onSave={saveVoice} status={voiceStatus} playbackStatus={speechState} onOpenSetup={()=>openSetup(['voice'])} onPreview={previewSpeech} onStop={stopSpeech} output={{value:voiceOutputValue,effectiveValue:effectiveVoiceRoute(s),speechLanguage:effectiveSpeechLanguage(s),characterOverride:Boolean(currentCharacter.voiceId),cloud:voiceOutputConfigs}} onOutputChange={setVoiceOutput}/>}/>}
{visionOpen&&<VisionDialog api={api} profile={{...visionProfile,visionEnabled:!!visionProfile.visionEnabled}} initialPrompt={visionPrompt} onPromptChange={setVisionPrompt} onConfigure={()=>{setApiInitialTask('vision');setVisionReturn(true);setVisionOpen(false);setModal('api')}} onClose={()=>setVisionOpen(false)}/>}
{confirmation&&<ConfirmDialog {...confirmation} onCancel={()=>setConfirmation(null)}/> }
{accountGate&&<AccountGate api={api} initialStatus={account?.status||''} onDone={async value=>{setAccount(value);setAccountGate(false);if(value?.profileId&&value.profileId!==(account?.profileId||'guest'))await reloadAccountProfile()}}/>}
{closeOpen&&<CloseDialog onChoose={closeChoice} onCancel={()=>setCloseOpen(false)} busy={closing}/>}
{handbookCharacterId&&<CharacterHandbook api={api} character={s.characters.find(item=>item.id===handbookCharacterId)||currentCharacter} models={models} activeConversationId={s.activeConversation||''} hasConversation={s.conversations.some(c=>c.characterId===handbookCharacterId&&Array.isArray(c.messages)&&c.messages.length>=2)} reducedMotion={reducedMotion} onChanged={refreshHandbookCounts} onClose={()=>setHandbookCharacterId(null)}/>}
</div>{sceneGallery&&<SceneGallery view={s.presentation?.sceneViews?.[sceneGallery.scene]} importedScenes={importedScenes} scene={sceneGallery.scene} motionEnabled={sceneMotion} onMotion={changeSceneMotion} onScene={id=>{selectScene(id);setSceneGallery(current=>current?{...current,scene:id}:current)}} timeOfDay={daylightHour} weather={sceneClimate.weather} returnFocus={sceneGallery.returnFocus} reducedMotion={reducedMotion} sceneToon={presentationConfig(s.presentation).sceneToon} onClose={()=>setSceneGallery(null)} onError={()=>{setSceneGallery(null);setNotice('三维景观未能显示，已返回设置；请检查图形加速或稍后重试。')}}/>}</SceneClimateContext.Provider>}
// Cache the root across Fast Refresh, keeping the original source entry intact.
const root = import.meta.hot
  ? (import.meta.hot.data.root ||= createRoot(document.getElementById('root')))
  : createRoot(document.getElementById('root'));
root.render(<App/>);
