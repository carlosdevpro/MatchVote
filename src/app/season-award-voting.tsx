import { useEffect, useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import ActionButton from '../components/ActionButton';
import { useClubs } from '../context/ClubContext';
import { usePlayers } from '../context/PlayerContext';
import { usePlayerAccounts } from '../context/PlayerAccountContext';
import { useAppTheme } from '../hooks/useAppTheme';

type Member = { id:string; name:string; playerId:string };
type Poll = { id:string; teamId:string; season:string; teamName:string; title:string; self:boolean; members:Member[]; votes:Record<string,string>; closed:boolean; reminded:number|null };
// Prototype store survives navigation, not an app reload. Never use as production authorisation.
let polls:Poll[]=[];
const listeners=new Set<()=>void>();
function save(p:Poll){polls=[...polls.filter(x=>x.id!==p.id),p];listeners.forEach(fn=>fn());}
export default function SeasonAwardVoting(){
 const router=useRouter(); const {activeTeam,getTeamById}=useClubs();
 const {getActiveTeamPlayers,playerIdentities}=usePlayers();
 const {activePlayerAccount,getActiveAccountPlayers}=usePlayerAccounts();
 const {theme}=useAppTheme(activeTeam?.clubId??undefined);
 const [,refresh]=useState(0); const title="Players' Player of the Season"; const [self,setSelf]=useState(false); const [filter,setFilter]=useState('All'); const [confirm,setConfirm]=useState(''); const [error,setError]=useState(''); const [choices,setChoices]=useState<Record<string,string>>({});
 useEffect(()=>{const fn=()=>refresh(x=>x+1);listeners.add(fn);const timer=setInterval(fn,1000);return()=>{listeners.delete(fn);clearInterval(timer);};},[]);
 useEffect(()=>{setChoices({});setConfirm('');setError('');},[activePlayerAccount?.id,activeTeam?.id]);
 const manager=__DEV__&&!activePlayerAccount&&activeTeam?.status==='active';
 const linked=new Set(__DEV__&&activePlayerAccount?getActiveAccountPlayers(playerIdentities).map(p=>p.id):[]);
 const members=(teamId:string,season:string):Member[]=>getActiveTeamPlayers(teamId).filter(p=>p.season===season).map(p=>({id:p.membershipId,playerId:p.id,name:`${p.firstName} ${p.lastName}`}));
 const eligible=(p:Poll)=>{const team=getTeamById(p.teamId);if(!team||team.status!=='active'||team.season!==p.season)return [];const current=new Set(members(p.teamId,p.season).map(m=>m.id));return p.members.filter(m=>linked.has(m.playerId)&&current.has(m.id));};
 const open=(p:Poll)=>!p.closed;
 const text={color:theme.text}; const card=[styles.card,{borderColor:theme.border}];
 const button=(label:string,action:()=>void,primary=false)=><ActionButton label={label} variant={primary?'primary':'neutral'} onPress={()=>{setError('');try{action();}catch(e){setError(e instanceof Error?e.message:'Unable to update voting.');}}}/>;
 function create(){if(!manager||!activeTeam)return;const roster=members(activeTeam.id,activeTeam.season);if(roster.length<2)throw new Error('At least two registered players are required.');if(polls.some(p=>p.teamId===activeTeam.id&&p.season===activeTeam.season&&p.title.toLowerCase()===title.trim().toLowerCase()))throw new Error('This award already exists for this season.');save({id:`award-${Date.now()}-${polls.length}`,teamId:activeTeam.id,season:activeTeam.season,teamName:activeTeam.name,title:title.trim(),self,members:roster,votes:{},closed:false,reminded:null});}
 function cast(id:string,voter:string,candidate:string){const p=polls.find(x=>x.id===id);if(!p||!activePlayerAccount||!open(p)||!eligible(p).some(m=>m.id===voter)||p.votes[voter]||!p.members.some(m=>m.id===candidate)||(!p.self&&voter===candidate))throw new Error('This vote is no longer available.');save({...p,votes:{...p.votes,[voter]:candidate}});}
 const visible=polls.filter(p=>manager?p.teamId===activeTeam?.id&&p.season===activeTeam?.season:eligible(p).length>0);
 return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={styles.content}><Text style={[styles.heading,text]}>End-of-Season Voting</Text>{manager&&!visible.length&&<View style={card}><Text style={[styles.heading,text]}>Players' Player of the Season</Text><Text style={text}>Voting stays open until you close it manually.</Text>{button(`Self-voting: ${self?'Allowed':'Disabled'}`,()=>setSelf(!self))}{button('Open Voting for Players',create,true)}</View>}
 {!!error&&<Text style={{color:'#dc2626'}}>{error}</Text>}
 {!visible.length&&<Text style={text}>No season award votes available.</Text>}
 {visible.map(p=>{const count=Object.keys(p.votes).length;const results=p.members.map(m=>({...m,total:Object.values(p.votes).filter(v=>v===m.id).length})).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name));return <View key={p.id} style={card}><Text style={[styles.heading,text]}>{p.title}</Text><Text style={text}>{p.teamName} · {p.season} · {open(p)?'Open':'Closed'}</Text>{manager?<><Text style={text}>{count} of {p.members.length} voted · {p.members.length-count} awaiting</Text><Text style={[styles.heading,text]}>Private results</Text>{results.map(m=><Text key={m.id} style={text}>{m.total>0&&m.total===results[0].total?'★ ':''}{m.name}: {m.total}</Text>)}<Text style={[styles.heading,text]}>Participation</Text>{['All','Voted','Awaiting'].map(f=><View key={f}>{button(f,()=>setFilter(f),filter===f)}</View>)}{p.members.filter(m=>filter==='All'||(filter==='Voted'?!!p.votes[m.id]:!p.votes[m.id])).map(m=><Text key={m.id} style={text}>{m.name} — {p.members.find(c=>c.id===p.votes[m.id])?.name??'Awaiting vote'}</Text>)}{open(p)&&<>{count<p.members.length&&button('Remind remaining players',()=>save({...p,reminded:Date.now()}))}{p.reminded&&<Text style={text}>Last reminder: {new Date(p.reminded).toLocaleString()}</Text>}{confirm===p.id?<><Text style={text}>Close voting with {p.members.length-count} outstanding votes?</Text>{button('Confirm Close',()=>{save({...p,closed:true});setConfirm('');},true)}{button('Cancel',()=>setConfirm(''))}</>:button('Close Voting',()=>setConfirm(p.id))}</>}{!open(p)&&<Text style={text}>{count?'Winner(s): '+results.filter(m=>m.total===results[0].total).map(m=>m.name).join(', '):'No votes received.'} · Private until publication is implemented.</Text>}</>:eligible(p).map(m=>{const key=p.id+':'+m.id;return <View key={m.id} style={card}><Text style={[styles.heading,text]}>{m.name}</Text>{p.votes[m.id]?<Text style={text}>Vote submitted for {p.members.find(c=>c.id===p.votes[m.id])?.name}.</Text>:open(p)?<>{!!p.reminded&&<Text style={text}>Reminder: please submit your vote.</Text>}<Text style={text}>Your selection is visible to team management. Choose one player.</Text>{p.members.filter(c=>p.self||c.id!==m.id).map(c=><View key={c.id}>{button(c.name,()=>setChoices(old=>({...old,[key]:c.id})),choices[key]===c.id)}</View>)}{button('Submit Vote',()=>cast(p.id,m.id,choices[key]),true)}</>:<Text style={text}>Voting closed.</Text>}</View>;})}</View>;})}{button('Back',()=>router.back())}</ScrollView>;
}
const styles=StyleSheet.create({content:{padding:16,gap:14,paddingBottom:40,width:'100%',maxWidth:800,alignSelf:'center'},heading:{fontSize:20,fontWeight:'700'},card:{borderWidth:1,borderRadius:12,padding:14,gap:9},input:{borderWidth:1,borderColor:'#94a3b8',borderRadius:8,padding:10}});
