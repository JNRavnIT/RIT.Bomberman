// Colleague avatars. Each entry describes a pixel-art character: avatars.js draws the small
// animated arena sprite and portraits.js the detailed select-screen portrait, both from these traits.
// `file` is just the reference photo the traits were taken from.
//
// Traits (all optional):
//   skin          colour
//   face          'oval' | 'long' | 'round' | 'full' | 'square'
//   faceWidth     -1..1 fine-tune (portrait)      faceLength  -1..1 fine-tune (portrait)
//   build         'slim' | 'average' | 'broad'   (portrait: shoulders and neck)
//   age           'young' | 'mid' | 'senior'     (portrait: smile folds, forehead lines)
//   ears          'big'                           ruddy       true for flushed cheeks
//   brows         'thin' | 'thick'               browColor   colour (default: darker hair)
//   eyeColor      colour of the iris
//   smile         'teeth' (smirk) | 'closed' (stern)
//   hair          colour
//   hairStyle     'bald' | 'short' | 'swept' | 'quiff' | 'spiky' | 'curly' | 'receding' | 'long' | 'pixie'
//                 portrait extras (the sprite uses the nearest style): 'sidepart' | 'crop' | 'buzz' | 'slick'
//   part          'left' | 'right' (sidepart)     fade   true for faded short sides
//   roots         colour of darker roots          rim    stubble rim on a shaved head: true or a colour
//   beard         'none' | 'stubble' | 'short' | 'full'      beardColor  colour (defaults to hair)
//   glasses       true/false     glassesShape 'rect' | 'round'     glassesColor colour
//   top           colour of shirt / sweater / jacket
//   topStyle      'shirt' | 'polo' | 'sweater' | 'blazer' | 'top' | 'vneck'
//   openCollar    true for a wide-open shirt collar     undershirt  colour of a T-shirt showing at the neck
//   collar        colour of a shirt collar showing above a sweater     collarPattern  true for a printed collar
//   shirt         colour of the shirt under a blazer
//   stripes       true for a striped shirt        pattern  'check' for a small check
//   pants         colour        earrings / necklace  true/false   earringColor / pendant  colours
//
// Select-screen portrait poses (portraits.js). The values below are placeholders until each
// colleague's personality pose is decided:
//   stance        standard pose: 'crossed' | 'hips' | 'guard' | 'thumbsup' | 'relaxed'
//   winPose       pose once selected: 'fist' | 'both'

const SKIN = { fair: '#f3cfb6', light: '#ecbc9c', warm: '#e6ab8a', ruddy: '#e79f80', tan: '#c08657' };
const EYES = { brown: '#5a3a26', blue: '#4f7fae', grey: '#6f8494', green: '#5f7f4e', dark: '#2e2018' };
const BLUE_SHIRT = '#a9c3ea', PALE_BLUE = '#c9dbf2', WHITE_SHIRT = '#f2f4f7', BLACK = '#1e1f25', TEE = '#f4f4f2';

window.COLLEAGUES = [
  { name: 'Alex', file: 'Alex.jpg', stance: 'crossed', winPose: 'fist',
    skin: SKIN.light, face: 'long', build: 'slim', age: 'senior', brows: 'thin', eyeColor: EYES.grey, smile: 'closed',
    hair: '#3b3430', hairStyle: 'slick', top: '#4d5968', topStyle: 'shirt' },
  { name: 'Babby', file: 'Babby.jpg', stance: 'hips', winPose: 'fist',
    skin: SKIN.light, face: 'long', faceWidth: -0.5, build: 'slim', ears: 'big', brows: 'thin', eyeColor: EYES.brown, smile: 'teeth',
    hairStyle: 'bald', rim: '#5a4a3e', beard: 'stubble', beardColor: '#6f6256', browColor: '#5a4636',
    top: PALE_BLUE, topStyle: 'shirt', undershirt: TEE },
  { name: 'Bruce', file: 'Bruce.jpg', stance: 'guard', winPose: 'fist',
    skin: SKIN.fair, face: 'full', build: 'average', age: 'young', brows: 'thick', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#6a4630', hairStyle: 'sidepart', part: 'left', beard: 'short', beardColor: '#9a5c36',
    glasses: true, glassesShape: 'rect', glassesColor: '#25252c', top: BLUE_SHIRT, topStyle: 'shirt', undershirt: TEE },
  { name: 'Danny', file: 'Danny.jpg', stance: 'thumbsup', winPose: 'both',
    skin: SKIN.light, face: 'round', build: 'average', ears: 'big', brows: 'thick', eyeColor: EYES.blue, smile: 'teeth',
    hairStyle: 'bald', beard: 'full', beardColor: '#7a4a2e', top: BLACK, topStyle: 'sweater', collar: '#2c3a5c', collarPattern: true },
  { name: 'Gogge', file: 'Gogge.jpg', stance: 'relaxed', winPose: 'fist',
    skin: SKIN.fair, face: 'full', faceWidth: 0.5, build: 'broad', age: 'young', brows: 'thick', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#4a3426', hairStyle: 'crop', beard: 'short', beardColor: '#5e412e', top: BLUE_SHIRT, topStyle: 'shirt' },
  { name: 'Graversen', file: 'Graversen.jpg', stance: 'crossed', winPose: 'fist',
    skin: SKIN.tan, face: 'oval', build: 'slim', age: 'young', brows: 'thick', eyeColor: EYES.dark, smile: 'teeth',
    hair: '#16141a', hairStyle: 'sidepart', part: 'right', fade: false, top: '#4a5262', topStyle: 'sweater', collar: WHITE_SHIRT },
  { name: 'Henrik', file: 'Henrik.jpg', stance: 'hips', winPose: 'fist',
    skin: SKIN.light, face: 'long', faceLength: 0.5, build: 'slim', age: 'senior', brows: 'thick', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#2a211c', hairStyle: 'crop', fade: false, top: '#eef2f8', topStyle: 'shirt', openCollar: true },
  { name: 'Jesper', file: 'Jesper.jpg', stance: 'guard', winPose: 'both',
    skin: SKIN.warm, face: 'full', faceWidth: 0.6, build: 'broad', brows: 'thin', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#3a2c24', hairStyle: 'crop', beard: 'stubble', top: '#a9c4df', topStyle: 'shirt', openCollar: true },
  { name: 'Jonina', file: 'Jonina.jpg', stance: 'thumbsup', winPose: 'fist',
    skin: SKIN.fair, face: 'long', faceWidth: -0.5, build: 'slim', brows: 'thin', eyeColor: EYES.green, smile: 'teeth',
    hair: '#7a6e66', hairStyle: 'long', glasses: true, glassesShape: 'round', glassesColor: '#3c3232',
    top: BLACK, topStyle: 'vneck', necklace: true, pendant: '#c0453a', pants: '#1d1d24' },
  { name: 'Lasse', file: 'Lasse.jpg', stance: 'relaxed', winPose: 'fist',
    skin: SKIN.ruddy, face: 'square', build: 'average', ruddy: true, brows: 'thin', eyeColor: EYES.blue, smile: 'teeth',
    hair: '#8a7a64', hairStyle: 'crop', beard: 'stubble', beardColor: '#8a7058', top: '#b4bfd2', topStyle: 'shirt', pattern: 'check' },
  { name: 'Lucas', file: 'Lucas.jpg', stance: 'crossed', winPose: 'both',
    skin: SKIN.fair, face: 'oval', build: 'average', age: 'young', brows: 'thick', eyeColor: EYES.brown, smile: 'closed',
    hair: '#3a2a22', hairStyle: 'curly', fade: true, top: BLACK, topStyle: 'polo' },
  { name: 'Niels', file: 'Niels.jpg', stance: 'hips', winPose: 'fist',
    skin: SKIN.fair, face: 'full', faceWidth: 0.4, build: 'broad', age: 'senior', ears: 'big', brows: 'thin', eyeColor: EYES.blue, smile: 'closed',
    hairStyle: 'bald', rim: '#b8a68e', browColor: '#a08a70', top: PALE_BLUE, topStyle: 'shirt' },
  { name: 'Olsen', file: 'Olsen.jpg', stance: 'guard', winPose: 'fist',
    skin: SKIN.light, face: 'long', build: 'slim', brows: 'thick', eyeColor: EYES.blue, smile: 'teeth',
    hair: '#8a6440', hairStyle: 'sidepart', part: 'right', beard: 'short', beardColor: '#8a5a3a', top: WHITE_SHIRT, topStyle: 'shirt' },
  { name: 'Stephmeister', file: 'Stephmeister.jpg', stance: 'thumbsup', winPose: 'both',
    skin: SKIN.fair, face: 'full', faceWidth: 0.4, build: 'broad', brows: 'thin', eyeColor: EYES.blue, smile: 'teeth',
    hair: '#b09a72', hairStyle: 'buzz', top: '#2c3546', topStyle: 'polo' },
  { name: 'Sussie', file: 'Sussie.jpg', stance: 'relaxed', winPose: 'fist',
    skin: SKIN.fair, face: 'oval', build: 'slim', brows: 'thin', browColor: '#8a7050', eyeColor: EYES.blue, smile: 'closed',
    hair: '#e4d0a0', hairStyle: 'pixie', roots: '#7a6044', top: BLACK, topStyle: 'blazer', shirt: '#f4f4f4',
    earrings: true, earringColor: '#1a1a1e', pants: '#1d1d24' },
  { name: 'Torben', file: 'Torben.jpg', stance: 'crossed', winPose: 'fist',
    skin: SKIN.light, face: 'square', build: 'average', age: 'senior', brows: 'thick', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#3a2c24', hairStyle: 'slick', beard: 'short', beardColor: '#8a5a3c',
    top: '#2f3a52', topStyle: 'blazer', pattern: 'check', shirt: '#f6f7f9', openCollar: true },
  { name: 'Tønne', file: 'Tønne.jpg', stance: 'hips', winPose: 'both',
    skin: SKIN.light, face: 'long', faceLength: 0.4, build: 'slim', brows: 'thin', eyeColor: EYES.brown, smile: 'teeth',
    hairStyle: 'bald', rim: '#6a5a50', beard: 'stubble', beardColor: '#6a5a4a', top: WHITE_SHIRT, topStyle: 'shirt', openCollar: true },
  { name: 'Vandorm', file: 'Vandorm.jpg', stance: 'guard', winPose: 'fist',
    skin: SKIN.fair, face: 'round', build: 'average', age: 'young', brows: 'thin', eyeColor: EYES.blue, smile: 'teeth',
    hair: '#9a7650', hairStyle: 'sidepart', part: 'left', top: BLACK, topStyle: 'sweater', collar: WHITE_SHIRT },
];
