import type { Clip } from '@/sim/world/ScenarioWorld';

export interface Scenario {
  id: string; title: string; short: string; description: string;
  /** The same situation played with and without hidden information. */
  clips: { assisted: Clip; legit: Clip };
  sees: string[]; suspicious: string[]; innocent: string[]; limits: string;
  radar?: boolean;
}

// Layout of the review yard: a long wall at z = -3 with a doorway at x = 5, a building corner at x = 13 / z = 7.
const DOOR = [5, 1.55, -3.4] as const;
const cam = { wall: { at: [-1, 11, 15], to: [-1, 0, -4] }, corner: { at: [2, 9, 15], to: [12, 0.5, 5] }, back: { at: [-15, 10, 14.5], to: [0, 0, 3] } } satisfies Record<string, Clip['camera']>;

const behindWall = (id: string, gaze: Clip['gaze'], marks: Clip['marks']): Clip => ({
  id, duration: 11, suspect: [[0, 0, 11], [3, -1, 8.5], [11, -1, 8.5]], targets: [{ name: 'Kestrel', path: [[0, -7, -6], [5, -7, -6], [7, -4.5, -6], [11, -4.5, -6]] }], gaze, marks, camera: cam.wall,
});
const throughCover = (id: string, gaze: Clip['gaze'], marks: Clip['marks']): Clip => ({
  id, duration: 12, suspect: [[0, 2, 9], [12, 2.5, 8]], targets: [{ name: 'Vektor', path: [[0, -10, -5.2], [4, -4, -5.2], [5, -4, -5.2], [9.5, 5, -5.2], [10.2, 5.1, -3.8], [12, 5.2, -1]] }], gaze, marks, camera: cam.wall,
});
const outsideView = (id: string, gaze: Clip['gaze'], marks: Clip['marks'], fast = false): Clip => ({
  id, duration: 10, suspect: [[0, 6, 5], [10, -2.5, 5]], targets: [{ name: 'Halden', path: fast ? [[0, 10.5, -8], [3.4, 5, -5], [5, 5, -1.5], [10, 5.4, 1.8]] : [[0, 11.5, -7], [6, 5.6, -5.6], [7.6, 5, -2], [10, 5.5, 0.8]] }], gaze, marks, camera: cam.back,
});
const corner = (id: string, gaze: Clip['gaze'], marks: Clip['marks']): Clip => ({
  id, duration: 11, suspect: [[0, 3, 11], [3, 5, 11.5], [11, 5, 11.5]], targets: [{ name: 'Corso', path: [[0, 16, 1], [3.5, 14.2, 3], [5, 14.2, 3], [6.5, 14.2, 1.2], [8, 14.2, -4], [9.2, 12.2, -4.4], [11, 11.4, 1.5]] }], gaze, marks, camera: cam.corner,
});
const radarPlay = (id: string, gaze: Clip['gaze'], marks: Clip['marks'], path: Clip['suspect']): Clip => ({
  id, duration: 12, suspect: path, gaze, marks, camera: cam.wall,
  targets: [{ name: 'Brandt', path: [[0, -9, -6], [12, -6, -6]] }, { name: 'Dragan', path: [[0, 9, -6], [7, 6, -5.5], [12, 5.2, -4.6]] }, { name: 'Lennox', path: [[0, 16, 3], [12, 16, 0]] }],
});

export const SCENARIOS: Scenario[] = [
  {
    id: 'wall', title: 'Enemy positioned behind a wall', short: 'Aim settles on an unseen opponent',
    description: 'The reviewed player enters the yard. An opponent stands behind a solid wall, makes no sound and has not been seen.',
    clips: {
      assisted: behindWall('wall-a', [[0, [0, 1.5, -3]], [1.6, { target: 0, error: 0.12 }, 8]], [{ t: 1.8, text: 'Crosshair leaves the doorway' }, { t: 2.6, text: 'Rests on a blank wall' }, { t: 6, text: 'Follows an unseen side step' }]),
      legit: behindWall('wall-l', [[0, [0, 1.5, -3]], [1.5, DOOR], [5, [-12.4, 1.55, -3]], [7.5, DOOR]], [{ t: 1.8, text: 'Checks the doorway' }, { t: 5.3, text: 'Checks the wall end' }, { t: 7.8, text: 'Returns to the doorway' }]),
    },
    sees: ['The crosshair rests on a featureless part of the wall.', 'It moves when the hidden opponent moves, and stops when the opponent stops.', 'Doorway and wall ends, the places an enemy can appear, get little attention.'],
    suspicious: ['Aim that settles at head height on a spot with no tactical value.', 'Small corrections that match movement nobody could see.'],
    innocent: ['A teammate called out the position.', 'The opponent was seen or heard there a moment earlier.', 'The player rests the crosshair anywhere while reading the map or chat.'],
    limits: 'A few seconds are easily coincidence. Only repeated matches with different opponents and positions carry weight.',
  },
  {
    id: 'tracking', title: 'Tracking an opponent through cover', short: 'Crosshair follows movement behind cover',
    description: 'An opponent walks along the back of the wall, pauses once, then steps through the doorway.',
    clips: {
      assisted: throughCover('track-a', [[0, [0, 1.5, -3]], [1, { target: 0, error: 0.15 }, 9]], [{ t: 1.4, text: 'Tracking starts' }, { t: 4.1, text: 'Stops with the opponent' }, { t: 9.9, text: 'Opponent appears, aim already there' }]),
      legit: throughCover('track-l', [[0, [0, 1.5, -3]], [1.2, [-12.4, 1.55, -3], 5], [3.2, DOOR, 5], [10.1, { target: 0, error: 0.2 }, 6]], [{ t: 1.5, text: 'Clears the wall end' }, { t: 3.5, text: 'Holds the doorway' }, { t: 10.2, text: 'Reacts after the opponent appears' }]),
    },
    sees: ['The view pans smoothly along a closed wall.', 'The pan pauses exactly when the opponent pauses.', 'When the opponent appears there is no correction, the aim is already in place.'],
    suspicious: ['Continuous tracking speed that matches a hidden opponent, including stops and turns.', 'No visible reaction time at the moment of contact.'],
    innocent: ['Footsteps can be followed by ear, usually with delay and larger errors.', 'Holding the doorway gives the same result at the end without any tracking before.'],
    limits: 'Spectator footage and demos can show slightly different aim than the player had. Check several situations before drawing conclusions.',
  },
  {
    id: 'reaction', title: 'Reacting to an opponent outside visibility', short: 'Turning before any cue exists',
    description: 'The reviewed player walks west. An opponent comes through the doorway behind them, walking quietly.',
    clips: {
      assisted: outsideView('react-a', [[0, [-16, 1.5, 5]], [1.7, { target: 0, error: 0.1 }, 11]], [{ t: 1.7, text: 'Turns around, opponent still hidden' }, { t: 4.6, text: 'Opponent comes into view' }]),
      legit: outsideView('react-l', [[0, [-16, 1.5, 5]], [5.4, [5, 1.5, -2], 8], [6.3, { target: 0, error: 0.25 }, 6]], [{ t: 3.4, text: 'Opponent sprints, audible footsteps' }, { t: 5.4, text: 'Turns towards the sound' }, { t: 6.3, text: 'Corrects onto the opponent' }], true),
    },
    sees: ['A sudden turn of more than 90 degrees without an obvious reason.', 'The turn ends precisely on the opponent.', 'It happens before the opponent could be seen.'],
    suspicious: ['Turns that start before sound or sight was possible.', 'Turns that end exactly on target, without searching.'],
    innocent: ['Footsteps, reloads and doors are audible to the player, but may be missing from your recording.', 'Experienced players check their back routinely.', 'Teammates share positions by voice.'],
    limits: 'Without the audio and voice chat of the player, an early turn alone stays inconclusive.',
  },
  {
    id: 'prefire', title: 'Repeatedly looking at opponents before they are visible', short: 'Aim anticipates every route change',
    description: 'An opponent approaches the corner of a building, hesitates, turns back and takes another way around.',
    clips: {
      assisted: corner('pre-a', [[0, [13, 1.5, 7]], [2.2, { target: 0, error: 0.12 }, 9]], [{ t: 2.5, text: 'Aims through the building' }, { t: 5.4, text: 'Notices the retreat' }, { t: 8.4, text: 'Waits at the new route' }]),
      legit: corner('pre-l', [[0, [13, 1.5, 7]], [2.4, [12.9, 1.55, 7.4], 5], [8, [12.8, 1.55, 0], 5], [9.6, { target: 0, error: 0.2 }, 6]], [{ t: 2.6, text: 'Holds the corner' }, { t: 8, text: 'Changes the angle after a while' }, { t: 9.7, text: 'Reacts after contact' }]),
    },
    sees: ['The player abandons a strong angle at the moment the opponent leaves it.', 'The new angle is correct right away.', 'This repeats over several encounters.'],
    suspicious: ['Changes of plan that line up with the hidden decisions of an opponent.', 'The same accuracy against unusual routes, where map knowledge does not help.'],
    innocent: ['Common angles are held by everyone. Being right there proves nothing.', 'Good players predict timings and rotations.'],
    limits: 'Judge how often it happens and how unusual the positions are. One correct guess is normal play.',
  },
  {
    id: 'radar', title: 'Radar information about players outside view', short: 'Decisions based on impossible knowledge', radar: true,
    description: 'The player uses a radar that shows all opponents. The crosshair never touches the hidden opponents for long, yet the route avoids all of them.',
    clips: {
      assisted: radarPlay('radar-a', [[0, [0, 1.5, -3]], [1.5, { target: 1, error: 1 }, 7], [2.6, [-4, 1.2, 4]], [4.5, { target: 2, error: 1 }, 7], [5.5, [-10, 1.3, 2]], [8.5, DOOR, 8]], [{ t: 1.6, text: 'Short glance at a hidden opponent' }, { t: 4.6, text: 'Glance at the next one' }, { t: 8.6, text: 'Takes position just in time' }], [[0, 4, 10], [2.6, 3, 8], [6, -4, 7], [8.5, -1.5, 5.5, 'c'], [12, -1.5, 5.5, 'c']]),
      legit: radarPlay('radar-l', [[0, [0, 1.5, -3]], [1.5, DOOR, 6], [4, [-12.4, 1.5, -3], 6], [6.5, [13, 1.5, 7], 6], [9, DOOR, 6]], [{ t: 1.6, text: 'Checks the doorway' }, { t: 4.1, text: 'Checks the wall end' }, { t: 6.6, text: 'Checks the corner' }], [[0, 4, 10], [5, 1, 8], [12, -0.5, 7]]),
    },
    sees: ['Brief glances towards hidden opponents instead of steady tracking.', 'A route that avoids every opponent.', 'Being prepared at the right place at the right time.'],
    suspicious: ['Flanks that are never checked because the player seems to know they are empty.', 'Well-timed retreats and ambushes over a whole match.'],
    innocent: ['Many games provide a legitimate radar fed by teammates.', 'Sound, kill messages and team calls reveal positions.'],
    limits: 'This is the hardest case to judge from video. Aim looks normal, so only decisions across many rounds can hint at it.',
  },
];

export type Verdict = 'normal' | 'suspicious' | 'inconclusive';
export const VERDICTS: Record<Verdict, string> = { normal: 'Normal', suspicious: 'Suspicious', inconclusive: 'Inconclusive' };
export interface Question { clip: Clip; context: string; answer: Verdict; why: string }

const c = (i: number, v: 'assisted' | 'legit'): Clip => SCENARIOS[i]!.clips[v];
export const QUIZ: Question[] = [
  { clip: c(1, 'assisted'), context: 'No sound cue, no teammate nearby. The review team found the same pattern in four other rounds.', answer: 'suspicious', why: 'The crosshair copies the speed and the pause of an opponent behind a closed wall, and the pattern repeats. That justifies a closer review. It is still not proof by itself.' },
  { clip: c(0, 'legit'), context: 'The player has just entered the yard.', answer: 'normal', why: 'The player checks the doorway and the wall end, the two places where an opponent can appear. The hidden opponent is never followed.' },
  { clip: c(2, 'assisted'), context: 'The recording has no game audio and no voice chat.', answer: 'inconclusive', why: 'The early turn looks odd, but footsteps or a call from a teammate could explain it. Without audio this single clip does not allow a judgement.' },
  { clip: c(3, 'legit'), context: 'The player holds a corner that is popular on this map.', answer: 'normal', why: 'The player waits at a common angle, keeps it while the opponent retreats, and reacts only after contact.' },
  { clip: c(3, 'assisted'), context: 'Seven encounters in this match show the same behaviour against different routes.', answer: 'suspicious', why: 'The aim follows hidden changes of direction through a building. Together with the repetition this is a strong pattern, worth reporting for review.' },
  { clip: c(2, 'legit'), context: 'The opponent was sprinting. Footsteps are audible at this distance.', answer: 'normal', why: 'The turn begins after the sprint, aims roughly at the sound and is corrected once the opponent is visible. That is a typical reaction to sound.' },
  { clip: c(0, 'assisted'), context: 'A teammate died at this wall five seconds earlier. Nothing else is known.', answer: 'inconclusive', why: 'The aim rests on a hidden opponent, but the position was probably called out. One clip with a plausible source of information is not enough.' },
  { clip: c(4, 'assisted'), context: 'The game has a team radar. You do not know what it displayed.', answer: 'inconclusive', why: 'Short glances and good timing can come from a shared team radar. You would need the information available to the team, and more rounds.' },
];
