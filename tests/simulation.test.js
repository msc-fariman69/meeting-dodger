import {test} from 'vitest';
import * as m from '../src/game/core/simulation';
import c from '../public/assets/game-config.json';
import {cases} from './core-cases.mjs';
for(const [name,fn] of cases(m,c))test(name,fn);
