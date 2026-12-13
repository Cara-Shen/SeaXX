// Original repo-native vector family. No network or runtime dependency added.
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const Jimp = require('jimp-compact');
const folder = path.resolve(__dirname, '../assets/avatars');
const designs = [
 ['whale-v1','鲸游','#E8F7F9',`<circle cx="186" cy="66" r="17" fill="#FEE813"/><path d="M47 121C62 74 139 68 170 112C184 133 185 146 200 137L214 115L218 147L202 163C177 193 74 193 51 151Z" fill="url(#blue)"/><path d="M51 146C99 170 150 153 179 143C179 172 108 193 70 172Z" fill="#FFF"/><path d="M116 159L147 182L139 148Z" fill="#126B78"/><circle cx="74" cy="125" r="4" fill="#123C43"/><path d="M74 98Q67 79 77 68M77 80Q92 67 96 77" fill="none" stroke="#58C9D5" stroke-width="7" stroke-linecap="round"/>`],
 ['ray-v1','飞鳐','#F3FAFB',`<circle cx="63" cy="68" r="17" fill="#FEE813"/><path d="M126 69C110 93 73 102 39 127C63 131 66 173 101 156L125 174L153 155C186 173 190 131 216 126C183 100 146 94 126 69Z" fill="url(#blue)"/><path d="M126 86C113 105 107 143 125 174C148 148 142 105 126 86Z" fill="#FFF"/><path d="M125 167Q112 190 140 204" fill="none" stroke="#126B78" stroke-width="7" stroke-linecap="round"/><circle cx="115" cy="122" r="3.5" fill="#123C43"/><circle cx="138" cy="122" r="3.5" fill="#123C43"/>`],
 ['jelly-v1','水母','#E8F7F9',`<circle cx="185" cy="66" r="17" fill="#FEE813"/><path d="M77 138Q60 170 85 186M105 143Q85 182 112 204M134 145Q120 177 143 196M162 139Q147 171 174 183" fill="none" stroke="#58C9D5" stroke-width="8" stroke-linecap="round"/><path d="M60 130C62 39 190 39 197 130Q181 148 162 136Q144 154 127 140Q108 154 91 138Q73 146 60 130Z" fill="url(#blue)"/><path d="M79 113Q88 63 125 66Q105 81 102 119Z" fill="#FFF" opacity=".9"/><path d="M62 129Q77 141 91 132Q109 146 127 134Q145 147 162 132Q181 143 195 129" fill="none" stroke="#126B78" stroke-width="5" stroke-linecap="round"/>`],
 ['shell-v1','扇贝','#FFFBD8',`<path d="M112 196C81 177 44 138 45 98C45 80 65 71 80 79C85 48 109 51 123 65C139 45 166 53 170 79C193 65 214 84 207 111C201 148 172 180 143 197Z" fill="url(#blue)"/><path d="M125 187L123 66M115 186L81 82M134 186L169 82M105 181L58 110M144 182L194 111" stroke="#FFF" stroke-width="6" stroke-linecap="round" opacity=".9"/><path d="M108 185Q127 176 146 185L151 201H102Z" fill="#126B78"/><circle cx="197" cy="57" r="12" fill="#FEE813"/>`],
 ['turtle-v1','海龟','#E8F7F9',`<circle cx="65" cy="63" r="16" fill="#FEE813"/><path d="M90 105Q55 84 53 105Q61 128 81 137L92 160Q65 180 81 193Q105 187 116 170L147 165Q169 192 185 179Q179 155 166 147L173 118Q202 107 191 88Q172 87 158 105Z" fill="#126B78"/><ellipse cx="173" cy="87" rx="18" ry="22" transform="rotate(30 173 87)" fill="#58C9D5"/><ellipse cx="127" cy="131" rx="47" ry="54" transform="rotate(30 127 131)" fill="url(#blue)"/><path d="M123 94L151 108L158 137L133 163L105 151L96 122Z" fill="none" stroke="#FFF" stroke-width="6" stroke-linejoin="round"/><path d="M126 97L112 119L120 143L144 148M111 120L98 121M120 143L106 151M144 148L154 135" fill="none" stroke="#FFF" stroke-width="5"/><circle cx="180" cy="81" r="3.5" fill="#123C43"/>`],
 ['nautilus-v1','海螺','#F3FAFB',`<circle cx="184" cy="64" r="16" fill="#FEE813"/><path d="M191 169Q184 195 148 194L119 175L139 142Z" fill="#126B78"/><path d="M178 172C219 97 150 49 104 65C54 80 43 148 83 176C116 201 163 180 167 149C170 118 137 96 115 112C90 126 102 156 121 152C138 150 133 135 125 137" fill="none" stroke="url(#blue)" stroke-width="27" stroke-linecap="round"/><path d="M177 169C206 108 154 63 109 77C67 90 58 146 89 167C115 185 151 169 155 146C159 123 137 107 119 117" fill="none" stroke="#FFF" stroke-width="6" stroke-linecap="round"/><path d="M175 162Q199 166 204 181M177 174Q195 186 191 200" fill="none" stroke="#58C9D5" stroke-width="7" stroke-linecap="round"/>`],
];
// The owner explicitly allows independent avatar colors. These illustration
// palettes do not become application theme/action colors.
const palettes = {
 'whale-v1': ['#EDF0FB','#788BC4','#4F6297','#E8BA91'],
 'ray-v1': ['#FBEFEA','#DD9B89','#A86960','#A6C9C9'],
 'jelly-v1': ['#F3EDF8','#B19BCB','#7C639C','#E6BAA2'],
 'shell-v1': ['#FFF5E7','#E1B777','#B88C53','#A8C7B2'],
 'turtle-v1': ['#EDF4E9','#8BB29A','#557E68','#E6BD87'],
 'nautilus-v1': ['#FFF0E8','#E2A58A','#B87760','#9DC7CC'],
};
async function main(){
 await fs.mkdir(folder,{recursive:true});
 const items=[];
 for(const [id,label,,art] of designs){
  const [bg,main,dark,accent]=palettes[id];
  const colored=art.replaceAll('#58C9D5',main).replaceAll('#126B78',dark).replaceAll('#FEE813',accent).replaceAll('#123C43','#303441');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><defs><linearGradient id="blue" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${main}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs><path fill="${bg}" d="M0 0H256V256H0Z"/><path d="M30 214Q60 202 88 214M181 218L215 210" fill="none" stroke="${main}" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/>${colored}</svg>`;
  await fs.writeFile(path.join(folder,id+'.svg'),svg);
  const result=spawnSync('rsvg-convert',['-w','256','-h','256'],{input:svg,maxBuffer:1024*1024});
  if(result.status!==0)throw Error(result.stderr.toString());
  const image=await Jimp.read(result.stdout);image.colorType(2);
  const bytes=await image.getBufferAsync(Jimp.MIME_PNG);await fs.writeFile(path.join(folder,id+'.png'),bytes);
  items.push(`<g transform="translate(${40+(items.length%3)*220},${65+Math.floor(items.length/3)*245})"><image width="176" height="176" href="data:image/png;base64,${bytes.toString('base64')}"/><text x="88" y="207" text-anchor="middle" fill="#126B78" font-size="21" font-family="sans-serif">${label}</text></g>`);
 }
 const board=`<svg xmlns="http://www.w3.org/2000/svg" width="700" height="590"><path fill="#FFF" d="M0 0H700V590H0Z"/><text x="40" y="36" font-family="sans-serif" font-size="24" fill="#123C43">SeaXX · 海洋伙伴</text>${items.join('')}</svg>`;
 const result=spawnSync('rsvg-convert',[],{input:board,maxBuffer:3*1024*1024});if(result.status!==0)throw Error(result.stderr.toString());
 await fs.writeFile(path.join(folder,'preview.png'),result.stdout);
 console.log('Generated six original SVG/PNG presets and preview.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
