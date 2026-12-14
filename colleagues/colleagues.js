// Colleague avatars. Each entry describes a pixel-art character; avatars.js draws and animates it.
// `file` is just the reference photo the traits were taken from.
//
// Traits (all optional):
//   skin          colour
//   face          'oval' | 'round' | 'square'
//   brows         'thin' | 'thick'
//   eyeColor      colour of the iris
//   smile         'teeth' | 'closed'
//   hair          colour
//   hairStyle     'bald' | 'short' | 'swept' | 'quiff' | 'spiky' | 'curly' | 'receding' | 'long' | 'pixie'
//   beard         'none' | 'stubble' | 'short' | 'full'      beardColor  colour (defaults to hair)
//   glasses       true/false     glassesShape 'rect' | 'round'     glassesColor colour
//   top           colour of shirt / sweater / jacket
//   topStyle      'shirt' | 'polo' | 'sweater' | 'blazer' | 'top'
//   collar        colour of a shirt collar showing above a sweater
//   shirt         colour of the shirt under a blazer
//   stripes       true for a striped shirt
//   pants         colour        earrings / necklace  true/false
//
// Select-screen portrait poses (portraits.js). The values below are placeholders until each
// colleague's personality pose is decided:
//   stance        standard pose: 'crossed' | 'hips' | 'guard' | 'thumbsup' | 'relaxed'
//   winPose       pose once selected: 'fist' | 'both'

const SKIN = { fair: '#f3cfb6', light: '#ecbc9c', warm: '#e6ab8a', ruddy: '#e79f80', tan: '#c08657' };
const EYES = { brown: '#5a3a26', blue: '#4f7fae', grey: '#6f8494', green: '#5f7f4e', dark: '#2e2018' };
const BLUE_SHIRT = '#a9c3ea', PALE_BLUE = '#c9dbf2', WHITE_SHIRT = '#f2f4f7', BLACK = '#1e1f25';

window.COLLEAGUES = [
  { name: 'Alex', file: 'Alex.jpg', stance: 'crossed', winPose: 'fist',
    skin: SKIN.light, face: 'oval', brows: 'thin', eyeColor: EYES.grey, smile: 'closed',
    hair: '#33261f', hairStyle: 'swept', top: '#4d5b6c', topStyle: 'shirt' },
  { name: 'Babby', file: 'Babby.jpg', stance: 'hips', winPose: 'fist',
    skin: SKIN.light, face: 'oval', brows: 'thin', eyeColor: EYES.brown, smile: 'teeth',
    hairStyle: 'bald', beard: 'stubble', beardColor: '#7a5c44', top: PALE_BLUE, topStyle: 'shirt' },
  { name: 'Bruce', file: 'Bruce.jpg', stance: 'guard', winPose: 'fist',
    skin: SKIN.fair, face: 'square', brows: 'thick', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#6a4630', hairStyle: 'quiff', beard: 'short', beardColor: '#7a5034', glasses: true, glassesShape: 'rect',
    top: BLUE_SHIRT, topStyle: 'shirt' },
  { name: 'Danny', file: 'Danny.jpg', stance: 'thumbsup', winPose: 'both',
    skin: SKIN.light, face: 'round', brows: 'thick', eyeColor: EYES.blue, smile: 'teeth',
    hairStyle: 'bald', beard: 'full', beardColor: '#6b4630', top: BLACK, topStyle: 'sweater', collar: '#3a4866' },
  { name: 'Gogge', file: 'Gogge.jpg', stance: 'relaxed', winPose: 'fist',
    skin: SKIN.fair, face: 'round', brows: 'thick', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#5a3d2a', hairStyle: 'quiff', beard: 'short', beardColor: '#6e4a32', top: BLUE_SHIRT, topStyle: 'shirt' },
  { name: 'Graversen', file: 'Graversen.jpg', stance: 'crossed', winPose: 'fist',
    skin: SKIN.tan, face: 'oval', brows: 'thick', eyeColor: EYES.dark, smile: 'teeth',
    hair: '#1c1818', hairStyle: 'swept', top: '#3e4a5c', topStyle: 'sweater', collar: WHITE_SHIRT },
  { name: 'Henrik', file: 'Henrik.jpg', stance: 'hips', winPose: 'fist',
    skin: SKIN.light, face: 'square', brows: 'thick', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#2c221d', hairStyle: 'short', top: WHITE_SHIRT, topStyle: 'shirt' },
  { name: 'Jesper', file: 'Jesper.jpg', stance: 'guard', winPose: 'both',
    skin: SKIN.warm, face: 'round', brows: 'thin', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#3a2c24', hairStyle: 'spiky', beard: 'stubble', top: '#a7c4e0', topStyle: 'shirt' },
  { name: 'Jonina', file: 'Jonina.jpg', stance: 'thumbsup', winPose: 'fist',
    skin: SKIN.fair, face: 'oval', brows: 'thin', eyeColor: EYES.green, smile: 'teeth',
    hair: '#7b6a5e', hairStyle: 'long', glasses: true, glassesShape: 'round', glassesColor: '#7a5e4e',
    top: BLACK, topStyle: 'top', necklace: true, pants: '#1d1d24' },
  { name: 'Lasse', file: 'Lasse.jpg', stance: 'relaxed', winPose: 'fist',
    skin: SKIN.ruddy, face: 'square', brows: 'thin', eyeColor: EYES.blue, smile: 'teeth',
    hair: '#8c7a62', hairStyle: 'short', beard: 'stubble', top: '#b9c3d6', topStyle: 'shirt', stripes: true },
  { name: 'Lucas', file: 'Lucas.jpg', stance: 'crossed', winPose: 'fist',
    skin: SKIN.fair, face: 'oval', brows: 'thick', eyeColor: EYES.brown, smile: 'closed',
    hair: '#3a2a22', hairStyle: 'curly', top: BLACK, topStyle: 'polo' },
  { name: 'Niels', file: 'Niels.jpg', stance: 'hips', winPose: 'both',
    skin: SKIN.fair, face: 'round', brows: 'thin', eyeColor: EYES.blue, smile: 'closed',
    hairStyle: 'bald', top: PALE_BLUE, topStyle: 'shirt' },
  { name: 'Olsen', file: 'Olsen.jpg', stance: 'guard', winPose: 'fist',
    skin: SKIN.light, face: 'square', brows: 'thick', eyeColor: EYES.blue, smile: 'teeth',
    hair: '#8a6440', hairStyle: 'short', beard: 'short', beardColor: '#8a6040', top: WHITE_SHIRT, topStyle: 'shirt' },
  { name: 'Stephmeister', file: 'Stephmeister.jpg', stance: 'thumbsup', winPose: 'fist',
    skin: SKIN.fair, face: 'round', brows: 'thin', eyeColor: EYES.blue, smile: 'teeth',
    hair: '#a89270', hairStyle: 'short', top: '#2c3546', topStyle: 'polo' },
  { name: 'Sussie', file: 'Sussie.jpg', stance: 'relaxed', winPose: 'fist',
    skin: SKIN.fair, face: 'oval', brows: 'thin', eyeColor: EYES.blue, smile: 'closed',
    hair: '#dcc28a', hairStyle: 'pixie', top: BLACK, topStyle: 'blazer', shirt: '#f4f4f4', earrings: true, pants: '#1d1d24' },
  { name: 'Torben', file: 'Torben.jpg', stance: 'crossed', winPose: 'both',
    skin: SKIN.light, face: 'square', brows: 'thick', eyeColor: EYES.brown, smile: 'teeth',
    hair: '#3a2c24', hairStyle: 'receding', beard: 'stubble', top: '#2f3a52', topStyle: 'blazer', shirt: '#f6f7f9' },
  { name: 'Tønne', file: 'Tønne.jpg', stance: 'hips', winPose: 'fist',
    skin: SKIN.light, face: 'oval', brows: 'thin', eyeColor: EYES.brown, smile: 'teeth',
    hairStyle: 'bald', beard: 'stubble', beardColor: '#6a5040', top: WHITE_SHIRT, topStyle: 'shirt' },
  { name: 'Vandorm', file: 'Vandorm.jpg', stance: 'guard', winPose: 'fist',
    skin: SKIN.fair, face: 'round', brows: 'thin', eyeColor: EYES.blue, smile: 'teeth',
    hair: '#9a7650', hairStyle: 'quiff', top: BLACK, topStyle: 'sweater', collar: WHITE_SHIRT },
];
