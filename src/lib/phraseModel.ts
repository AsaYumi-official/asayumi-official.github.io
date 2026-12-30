// budoux の入口を読むと、使わない言語とHTML処理まで全ページに入るため、
// 日本語の区切りに必要な2つだけを直接読む。
import {Parser} from '../../node_modules/budoux/module/parser.js';
import {model as jaModel} from '../../node_modules/budoux/module/data/models/ja.js';
export function makeJapanesePhraseParser(){return new Parser(jaModel)}
