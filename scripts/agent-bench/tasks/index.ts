import type {Task} from '../oracle';
import {task as t01} from './01-walk-sit';
import {task as t02} from './02-wave-walking';
import {task as t03} from './03-step-curb';
import {task as t04} from './04-jump-block';
import {task as t05} from './05-mug-drink';
import {task as t06} from './06-high-shelf';
import {task as t07} from './07-define-move';
import {task as t08} from './08-limp';
import {task as t09} from './09-run-stop';
import {task as t10} from './10-impossible';

/** In order of rising difficulty. */
export const tasks: Task[] = [t01, t02, t09, t03, t04, t05, t06, t07, t08, t10];
