import {makeSound,SFX} from '../../apps/web/src/lib/sfx.ts'; import fs from 'fs';
const L={};for(const {id} of SFX)for(const s of[0,1])for(const i of(id=='tecla'?[...Array(16).keys()]:[0,1,2])){const o=makeSound(id,!!s,i);fs.writeFileSync(`sx/${id}-${s}-${i}.f32`,Buffer.from(o.data.buffer));L[`${id}-${s}-${i}`]=o.lead}
fs.writeFileSync('sx/lead.json',JSON.stringify(L));
