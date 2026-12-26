import type { MakerDesignState } from './maker-state';

export type IdeaMood = 'all' | 'dopamine' | 'focus' | 'stoic' | 'calm' | 'gym';

export const IDEAS: { text: string; author: string; mood: Exclude<IdeaMood, 'all'> }[] = [
  { text: 'Direction over speed.', author: '', mood: 'dopamine' },
  { text: 'Start before you feel ready.', author: '', mood: 'dopamine' },
  { text: 'Today is a clean page.', author: '', mood: 'dopamine' },
  { text: 'Small steps compound.', author: '', mood: 'dopamine' },
  { text: 'Nothing great was ever achieved without enthusiasm.', author: 'Ralph Waldo Emerson', mood: 'dopamine' },
  { text: 'Good things take time.', author: '', mood: 'dopamine' },
  { text: 'One honest hour.', author: '', mood: 'focus' },
  { text: 'One task. One hour. Phone away.', author: '', mood: 'focus' },
  { text: 'Less noise.\nMore focus.', author: '', mood: 'focus' },
  { text: 'Done is better than perfect.', author: '', mood: 'focus' },
  { text: 'Your future self is watching.', author: '', mood: 'focus' },
  { text: 'Quietly unstoppable.', author: '', mood: 'focus' },
  { text: 'The universe is transformation: life is opinion.', author: 'Marcus Aurelius', mood: 'stoic' },
  { text: 'We suffer more often in imagination than in reality.', author: 'Seneca', mood: 'stoic' },
  { text: 'No great thing is created suddenly.', author: 'Epictetus', mood: 'stoic' },
  { text: 'A journey of a thousand miles begins with a single step.', author: 'Lao Tzu', mood: 'stoic' },
  { text: 'Such as are thy habitual thoughts, such also will be the character of thy mind.', author: 'Marcus Aurelius', mood: 'stoic' },
  { text: 'Things do not change; we change.', author: 'Henry David Thoreau', mood: 'stoic' },
  { text: 'Protect your peace.', author: '', mood: 'calm' },
  { text: 'Softly, keep going.', author: '', mood: 'calm' },
  { text: 'Where attention goes, energy flows.', author: '', mood: 'calm' },
  { text: 'Be gentle. Keep going.', author: '', mood: 'calm' },
  { text: 'Rest is part of the work.', author: '', mood: 'calm' },
  { text: 'Slow is still moving.', author: '', mood: 'calm' },
  { text: 'Earned, not given.', author: '', mood: 'gym' },
  { text: 'Show up. Lift. Repeat.', author: '', mood: 'gym' },
  { text: 'Do it tired. Do it anyway.', author: '', mood: 'gym' },
  { text: 'Strong is built one rep at a time.', author: '', mood: 'gym' },
  { text: 'Keep the promise you made yourself.', author: '', mood: 'gym' },
];

export function applyStarter(st: MakerDesignState, id: string, firstPhoto: string) {
  st.ox = 0;
  st.oy = 0;
  st.zoom = 100;
  st.contrast = 100;
  st.sat = 100;
  st.topacity = 100;
  st.twidth = 76;
  if (id === 'dopamine') {
    Object.assign(st, {
      bg: 'g-peach',
      text: 'Direction\nover speed.',
      author: '',
      font: 'italic',
      scale: 'l',
      fsize: 122,
      pos: 'middle',
      tx: 0.5,
      ty: 0.48,
      align: 'center',
      ink: '#151515',
      tback: 'none',
      dim: 4,
      blur: 0,
      grade: 'warm',
      vig: 8,
      grain: 6,
    });
  } else if (id === 'quietfocus') {
    Object.assign(st, {
      bg: 'g-night',
      text: 'focus mode:\none honest hour',
      author: '',
      font: 'mono',
      scale: 'm',
      fsize: 98,
      pos: 'middle',
      tx: 0.5,
      ty: 0.5,
      align: 'center',
      ink: '#f3e9d8',
      tback: 'none',
      dim: 16,
      blur: 0,
      grade: 'none',
      vig: 22,
      grain: 4,
    });
  } else if (id === 'editorial') {
    Object.assign(st, {
      bg: 'g-linen',
      text: 'Softly,\nkeep going.',
      author: '',
      font: 'italic',
      scale: 'l',
      fsize: 118,
      pos: 'middle',
      tx: 0.22,
      ty: 0.5,
      align: 'left',
      ink: '#151515',
      tback: 'none',
      dim: 0,
      blur: 0,
      grade: 'matte',
      vig: 6,
      grain: 8,
    });
  } else if (id === 'stoic') {
    Object.assign(st, {
      bg: firstPhoto,
      text: 'We suffer more often in imagination than in reality.',
      author: 'Seneca',
      font: 'serif',
      scale: 'm',
      fsize: 100,
      pos: 'middle',
      tx: 0.5,
      ty: 0.54,
      align: 'center',
      ink: '#f3e9d8',
      tback: 'shadow',
      dim: 36,
      blur: 0,
      grade: 'moody',
      vig: 28,
      grain: 6,
    });
  } else if (id === 'amoled') {
    Object.assign(st, {
      bg: 'black',
      text: 'Less noise.\nMore focus.',
      author: '',
      font: 'sans',
      scale: 'm',
      fsize: 100,
      pos: 'middle',
      tx: 0.5,
      ty: 0.5,
      align: 'center',
      ink: '#ffffff',
      tback: 'none',
      dim: 0,
      blur: 0,
      grade: 'none',
      vig: 0,
      grain: 0,
    });
  } else if (id === 'clean') {
    Object.assign(st, {
      bg: firstPhoto,
      text: '',
      author: '',
      font: 'serif',
      dim: 10,
      blur: 0,
      grade: 'none',
      vig: 10,
      grain: 0,
    });
  }
}
