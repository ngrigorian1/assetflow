import { Angry, Frown, Laugh, Meh, Smile } from 'lucide-react-native';

/** The five faces, in the order of FACES: Awful to Great. */
const ICONS = [Angry, Frown, Meh, Smile, Laugh];

export function FaceIcon({
  face,
  color,
  size = 28,
}: {
  face: number;
  color: string;
  size?: number;
}) {
  const Icon = ICONS[face] ?? Meh;
  return <Icon size={size} color={color} />;
}
