import{D as d,r as i,j as t,B as s}from"./index-BP3ml8xC.js";/**
 * @license lucide-react v0.383.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=d("CheckCheck",[["path",{d:"M18 6 7 17l-5-5",key:"116fxf"}],["path",{d:"m22 10-7.5 7.5L13 16",key:"ke71qq"}]]);function f({onConfirm:r,disabled:l}){const[c,a]=i.useState(!1),[o,n]=i.useState(!1),p=async e=>{e.stopPropagation(),n(!0);try{await r()}finally{n(!1),a(!1)}};return c?t.jsxs("span",{onClick:e=>e.stopPropagation(),style:{display:"inline-flex",alignItems:"center",gap:"var(--sp-2)",fontSize:"var(--t-body)",color:"var(--ink-2)"},children:["Download and import now?",t.jsx(s,{size:"sm",variant:"primary",disabled:o,onClick:p,children:"Yes"}),t.jsx(s,{size:"sm",disabled:o,onClick:e=>{e.stopPropagation(),a(!1)},children:"Cancel"})]}):t.jsxs(s,{size:"sm",disabled:l,onClick:e=>{e.stopPropagation(),a(!0)},title:"Skip the wait (gone from tinyleagues and 8 h idle, or 4 h idle after 7am): download the whole log and import it now.",children:[t.jsx(k,{size:14,"aria-hidden":!0})," Mark complete"]})}export{f as M};
