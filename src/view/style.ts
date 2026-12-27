import { MONO, SANS, color } from "./theme";

export const STYLE = `
:root{color-scheme:light}
*{box-sizing:border-box}
body{margin:0 auto;max-width:1480px;padding:32px 40px 64px;background:${color("surface")};color:${color("ink")};font:14px/1.5 ${SANS}}
h1,h2,h3,p,dl,dd,ol{margin:0}
h1{font-size:24px;font-weight:600;line-height:1.25}
h2{font-size:16px;font-weight:600}
h3{margin:24px 0 8px;font-size:14px;font-weight:600}
.logo svg{width:24px}
p,dt,small{color:${color("quiet")}}
.title{display:flex;align-items:center;gap:10px}
.top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px 48px;padding-bottom:24px;border-bottom:1px solid ${color("rule")}}
dl{display:flex;flex-wrap:wrap;gap:16px 40px}
dt,small{font-size:12px}
dd{font-size:20px;font-weight:600;line-height:1.3;font-variant-numeric:tabular-nums}
small{display:block;font-weight:400}
main{display:grid;grid-template-columns:minmax(0,560px) minmax(0,784px);justify-content:space-between;gap:56px;padding-top:24px}
.list{margin:0 -8px;padding:0 8px;position:sticky;top:16px;align-self:start;max-height:calc(100vh - 32px);overflow-y:auto}
.detail{display:grid;gap:24px}
#differences{margin-left:-8px}
section header{display:flex;align-items:baseline;justify-content:space-between}
.view{margin:12px 0}
svg{display:block;max-width:100%;height:auto}
button{padding:6px 12px;border:1px solid ${color("rule")};border-radius:6px;background:${color("surface")};color:inherit;font:inherit;cursor:pointer}
button:hover{background:${color("raised")}}
button.quiet{padding:0;border:0;background:none;color:${color("quiet")};font-size:12px}
button.quiet:hover{text-decoration:underline}
form{display:grid;gap:8px}
label{font-size:16px;font-weight:600}
input{width:100%;padding:8px 12px;border:1px solid ${color("model")};border-radius:6px;background:${color("surface")};color:inherit;font:16px ${MONO}}
input[aria-invalid=true]{outline:2px solid ${color("agent")}}
output{display:flex;align-items:center;gap:16px;min-height:48px;white-space:pre-wrap}
output svg{flex:none}
output strong::first-letter{text-transform:uppercase}
.legend{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12px}
.legend button,.legend span{display:inline-flex;align-items:center;gap:6px;padding:2px 0;border:0}
.mark{cursor:pointer}
.list .mark:hover rect:first-child{fill:${color("raised")}}
.detail .mark:hover path{filter:brightness(.92)}
.strip{cursor:pointer;touch-action:pan-y;user-select:none}
.strip .picked{opacity:1;outline:2px solid ${color("ink")}}
:focus-visible{outline:2px solid ${color("explore")};outline-offset:2px;border-radius:6px}
dialog{width:min(960px,calc(100vw - 32px));max-height:calc(100vh - 64px);padding:0 24px 24px;border:0;border-radius:12px;color:inherit;box-shadow:0 16px 48px rgb(0 0 0/.24)}
dialog::backdrop{background:rgb(0 0 0/.32)}
body:has(dialog[open]){overflow:hidden}
dialog header{position:sticky;top:0;display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px;padding:24px 0 12px;background:${color("surface")}}
dialog header div{flex:1 1 240px;min-width:0;overflow-wrap:anywhere}
code{font:13px/1.7 ${MONO};overflow-wrap:anywhere}
code i{color:${color("quiet")};font-style:normal}
ol{padding:0;list-style:none}
li{display:grid;grid-template-columns:40px 88px minmax(0,1fr);align-items:start;padding:4px 8px;border-radius:6px}
li.hit{background:${color("raised")}}
.blocks{display:flex;flex-wrap:wrap;gap:2px;min-height:22px;align-items:center}
.word{color:${color("quiet")};font:12px/22px ${MONO};user-select:none}
#tip{position:fixed;z-index:2;padding:4px 8px;border-radius:4px;background:${color("ink")};color:${color("surface")};font:12px ${MONO};pointer-events:none}
@media (max-width:1240px){main{grid-template-columns:minmax(0,784px);justify-content:center;gap:40px}.list{position:static;max-height:none}}
@media (max-width:640px){body{padding:20px 16px 48px}.view{overflow-x:auto}.view svg{max-width:none}li{grid-template-columns:40px minmax(0,1fr)}.word{display:none}}
`;
