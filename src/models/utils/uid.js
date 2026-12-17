/**
 * Permanent ids for cues and chases: what a control target's address is made of, so a binding
 * follows its cue or chase whatever its pool id or row (models/DMX/targets.js)
 *
 * @module uid
 */

/**
 * A new permanent id: 8 random base-36 characters (about 2.8e12 values, so two in one show
 * never meet in practice)
 *
 * @returns {String}
 */
export default function newUid() {
  let uid = '';
  while (uid.length < 8) uid += Math.floor(Math.random() * 36).toString(36);
  return uid;
}
