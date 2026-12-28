import { Demos, type DemosPose } from "@/components/demos/Demos";

/**
 * Demos on a line the width of the phone, in whatever room is left between the
 * words and the key. It is what holds a screen of a flow that has nothing else
 * on it, and he is the size the room is: big on a tall phone, small on a short one.
 */
export function Stand({ pose, open, arrive = true, talking = false }: { pose: DemosPose; /** his letter's flap is up (`pose="letter"`) */ open?: boolean; /** he lands on it as the screen opens */ arrive?: boolean; talking?: boolean }) {
  return <div className="stand" data-gap-stage="" aria-hidden="true"><Demos pose={pose} open={open} size="100%" arrive={arrive} talking={talking} /></div>;
}
