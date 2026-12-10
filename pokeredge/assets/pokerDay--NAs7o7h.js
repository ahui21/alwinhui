import{z as o}from"./index-DnR6FUgK.js";/**
 * @license lucide-react v0.383.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p=o("Trophy",[["path",{d:"M6 9H4.5a2.5 2.5 0 0 1 0-5H6",key:"17hqa7"}],["path",{d:"M18 9h1.5a2.5 2.5 0 0 0 0-5H18",key:"lmptdp"}],["path",{d:"M4 22h16",key:"57wxv0"}],["path",{d:"M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22",key:"1nw9bq"}],["path",{d:"M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22",key:"1np0yb"}],["path",{d:"M18 2H6v7a6 6 0 0 0 12 0V2Z",key:"u46fv3"}]]),r=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"});function i(t=Date.now()){const e=Object.fromEntries(r.formatToParts(new Date(t)).map(a=>[a.type,a.value]));return new Date(Date.UTC(+e.year,+e.month-1,+e.day-(+e.hour%24<7?1:0))).toISOString().slice(0,10)}const h=(t,e)=>new Date(Date.parse(`${t}T00:00:00Z`)+e*864e5).toISOString().slice(0,10);export{p as T,h as a,i as p};
