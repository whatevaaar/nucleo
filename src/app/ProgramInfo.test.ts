import {it, expect} from 'vitest';
import {pieceModel} from '../duelo';
import {programFit} from './ProgramInfo';

it('explica la sinergia con cartas del equipo y del mazo activo',()=>{
  expect(programFit('ariete',[],[pieceModel('Tanque-legs')])).toContain('Guardia');
  expect(programFit('piston',['inyeccion'],[])).toContain('Inyección');
  expect(programFit('despiece',[],[pieceModel('Escarabajo-torso')])).toContain('+12');
  expect(programFit('ariete',['asedio'],[])).toContain('1 de esta familia');
});
