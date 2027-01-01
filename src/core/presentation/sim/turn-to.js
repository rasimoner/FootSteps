import { Matrix4, Object3D, Quaternion } from 'three';

const { DEFAULT_UP } = Object3D;

// How a camera at `position` is turned when it looks at `point`.
export const turnTo = (point, position) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, point, DEFAULT_UP));
