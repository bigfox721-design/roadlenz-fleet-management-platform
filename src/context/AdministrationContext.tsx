import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export const ADMIN_ROLES = ["Super Admin", "Company Admin", "Operator", "Customer", "Viewer"] as const;
export type AdminRole = typeof ADMIN_ROLES[number];
export type AccountStatus = "Active" | "Inactive" | "Pending";
export type AdminUser = { id:string; name:string; email:string; phone:string; company:string; role:AdminRole; status:AccountStatus; scope:string; lastLogin:string|null; invitedAt:string };
export type AuditRecord = { id:string; action:string; actor:string; resource:string; timestamp:string; status:"Success"|"Failed"|"Pending"; details:string };
type AdminData={users:AdminUser[];audit:AuditRecord[];console:"Executive Console"|"Unified Pro";zoomRestricted:boolean};
const STORAGE="roadlenz-administration-v1";
const COMPANIES=["RoadLenz HQ","PRM","PRM Travels","BigFox","Kaveri Logistics","South Coast Carriers","Metroline Transport","Unassigned"];
const seed=():AdminData=>{
 const roles:AdminRole[]=["Super Admin","Company Admin","Operator","Customer","Viewer"];
 const names=["Arun Kumar","Meena Raj","Karthik S","Priya Narayanan","Ravi Prakash","Divya Menon","Suresh Babu","Anitha Kumar","Vignesh R","Lakshmi Devi","Balaji S","Nandhini R","Gopal Krishnan","Sathya M","Dinesh Kumar","Janani S","Mohan Raj","Revathi P","Saravanan K","Keerthi V"];
 const users=names.map((name,i)=>({id:`USR-${String(1001+i).padStart(4,"0")}`,name,email:`${name.toLowerCase().replace(/[^a-z]+/g,".").replace(/^\.|\.$/g,"")}@example.test`,phone:`+91 98${String(41000000+i).slice(0,8)}`,company:COMPANIES[i%7],role:i===0?roles[0]:roles[((i-1)%4)+1],status:(i%8===0?"Pending":i%7===0?"Inactive":"Active") as AccountStatus,scope:i===0?"Platform":(["Company","Assigned fleet","Company","Assigned fleet"] as const)[(i-1)%4],lastLogin:i%8===0?null:new Date(Date.now()-(i*7+2)*3600000).toISOString(),invitedAt:new Date(Date.now()-(i+2)*86400000).toISOString()}));
 const actions=["Login","Logout","User created","User updated","Role modification","Device assignment","Vehicle updated","Video session started","Video session stopped","Configuration changed","Safety event captured"];
 const resources=["Authentication","Users","Roles & Permissions","Device RL-DEMO-UN-201","Vehicle TN09DC4016","Video Monitor","Console Preferences","Safety Events"];
 const audit:AuditRecord[]=Array.from({length:200},(_,i)=>({id:`AUD-${String(5000+i).padStart(5,"0")}`,action:actions[i%actions.length],actor:users[(i*7)%users.length].name,resource:resources[(i*3)%resources.length],timestamp:new Date(Date.now()-i*18*60000).toISOString(),status:i%37===0?"Failed":i%29===0?"Pending":"Success",details:`${actions[i%actions.length]} recorded in the local fictional activity stream. No production audit service is connected.`}));
 return {users,audit,console:"Unified Pro",zoomRestricted:false};
};
function load():AdminData{try{const v=JSON.parse(localStorage.getItem(STORAGE)||"null") as AdminData|null;if(v&&Array.isArray(v.users)&&Array.isArray(v.audit))return v}catch{}return seed()}
type UserDraft=Omit<AdminUser,"id"|"lastLogin"|"invitedAt">;
type AdminContextValue=AdminData&{saveUser:(draft:UserDraft,id?:string)=>string|null;deleteUser:(id:string)=>void;setConsole:(value:AdminData["console"])=>void;setZoomRestricted:(value:boolean)=>void;addAudit:(action:string,resource:string,details:string,status?:AuditRecord["status"])=>void};
const Context=createContext<AdminContextValue|null>(null);
export function AdministrationProvider({children}:{children:ReactNode}){
 const [data,setData]=useState<AdminData>(load);
 useEffect(()=>{localStorage.setItem(STORAGE,JSON.stringify(data))},[data]);
 const addAudit=useCallback((action:string,resource:string,details:string,status:AuditRecord["status"]="Success")=>setData(d=>({ ...d,audit:[{id:`AUD-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,action,actor:"Arun Kumar · demo administrator",resource,timestamp:new Date().toISOString(),status,details:`${details} (local demo activity; not server-authoritative)`},...d.audit].slice(0,200)})),[]);
 const saveUser=useCallback((draft:UserDraft,id?:string)=>{
  const duplicate=data.users.some(u=>u.email.trim().toLowerCase()===draft.email.trim().toLowerCase()&&u.id!==id);
  if(duplicate)return "A user with this email address already exists.";
  if(id){const old=data.users.find(u=>u.id===id);setData(d=>({...d,users:d.users.map(u=>u.id===id?{...u,...draft}:u)}));addAudit("User updated",id,`Updated user ${draft.name} (${draft.email})`);if(old&&old.role!==draft.role)addAudit("Role modification",id,`Changed ${draft.name} from ${old.role} to ${draft.role}`)}
  else {const user:AdminUser={...draft,id:`USR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,5).toUpperCase()}`,lastLogin:null,invitedAt:new Date().toISOString()};setData(d=>({...d,users:[user,...d.users]}));addAudit("User created",user.id,`Created user ${user.name} (${user.email})`)}
  return null;
 },[data.users,addAudit]);
 const deleteUser=useCallback((id:string)=>{const user=data.users.find(u=>u.id===id);setData(d=>({...d,users:d.users.filter(u=>u.id!==id)}));addAudit("User deleted",id,`Deleted ${user?.email||id}`)},[data.users,addAudit]);
 const setConsole=useCallback((value:AdminData["console"])=>setData(d=>({...d,console:value})),[]);
 const setZoomRestricted=useCallback((value:boolean)=>setData(d=>({...d,zoomRestricted:value})),[]);
 useEffect(()=>{if(!data.zoomRestricted||data.console!=="Unified Pro")return;const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&["+","=","-","0","_"] .includes(e.key)){e.preventDefault()}};const wheel=(e:WheelEvent)=>{if(e.ctrlKey||e.metaKey)e.preventDefault()};window.addEventListener("keydown",key,{capture:true});window.addEventListener("wheel",wheel,{capture:true,passive:false});return()=>{window.removeEventListener("keydown",key,true);window.removeEventListener("wheel",wheel,true)}},[data.zoomRestricted,data.console]);
 const value=useMemo(()=>({...data,saveUser,deleteUser,setConsole,setZoomRestricted,addAudit}),[data,saveUser,deleteUser,setConsole,setZoomRestricted,addAudit]);
 return <Context.Provider value={value}>{children}</Context.Provider>
}
export function useAdministration(){const value=useContext(Context);if(!value)throw new Error("useAdministration must be used inside AdministrationProvider");return value}
