/* Brings the bones up to date in the world. three works out the whole body each time it is asked, and one picture changes a
   pose a dozen times: here no more is worked out than what has moved. */

// The whole skeleton, after its model or any of its bones has moved. What is skinned to it follows when it is drawn.
export function refreshBody({ model, bones }) {
  refreshBone(model);
  bones.Hips.updateMatrixWorld(true);
}

// The same after nothing but his legs has moved.
export function refreshLegs({ bones }) {
  for (const side of ['Left', 'Right']) bones[`${side}UpLeg`].updateMatrixWorld(true);
}

// One bone alone; those that hang on it are still where they were.
export function refreshBone(bone) {
  bone.updateMatrix();
  if (bone.parent) bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld, bone.matrix);
  else bone.matrixWorld.copy(bone.matrix);
}

const HEIGHT = 13; // where a matrix has it

// Lifts a body that is up to date as it is, and all of its bones with it.
export function raiseBody({ model, bones }, metres) {
  if (metres === 0) return;
  model.position.y += metres;
  model.matrix.elements[HEIGHT] += metres;
  model.matrixWorld.elements[HEIGHT] += metres;
  for (const name in bones) bones[name].matrixWorld.elements[HEIGHT] += metres;
}

// Where a bone is in the world, as it was last brought up to date.
export const placeOf = (bone, out) => out.setFromMatrixPosition(bone.matrixWorld);
