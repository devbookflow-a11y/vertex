import React from 'react';
import {
  Activity,
  Bike,
  BookOpen,
  Camera,
  Coffee,
  Compass,
  Dumbbell,
  Flame,
  Footprints,
  Gamepad2,
  Heart,
  Music,
  Palette,
  Sparkles,
  Star,
  Target,
  Trophy,
} from 'lucide-react';

export interface ActivityIconOption {
  id: string;
  label: string;
  Icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
}

export const ACTIVITY_ICON_OPTIONS: ActivityIconOption[] = [
  { id: 'trophy', label: 'Esporte / Jogo', Icon: Trophy },
  { id: 'music', label: 'Música / Instrumento', Icon: Music },
  { id: 'dumbbell', label: 'Treino / Força', Icon: Dumbbell },
  { id: 'footprints', label: 'Caminhada / Corrida', Icon: Footprints },
  { id: 'bike', label: 'Pedal / Ciclismo', Icon: Bike },
  { id: 'book', label: 'Leitura / Estudo', Icon: BookOpen },
  { id: 'palette', label: 'Arte / Criatividade', Icon: Palette },
  { id: 'camera', label: 'Fotografia', Icon: Camera },
  { id: 'gamepad', label: 'Games / Lazer', Icon: Gamepad2 },
  { id: 'coffee', label: 'Encontro / Café', Icon: Coffee },
  { id: 'heart', label: 'Bem-estar', Icon: Heart },
  { id: 'compass', label: 'Exploração / Passeio', Icon: Compass },
  { id: 'flame', label: 'Prática Intensa', Icon: Flame },
  { id: 'target', label: 'Meta / Precisão', Icon: Target },
  { id: 'activity', label: 'Movimento', Icon: Activity },
  { id: 'sparkles', label: 'Hobby / Livre', Icon: Sparkles },
  { id: 'star', label: 'Especial', Icon: Star },
];

const ICON_MAP = new Map(ACTIVITY_ICON_OPTIONS.map((item) => [item.id, item.Icon]));

export function getActivityIcon(
  iconId: string
): React.FC<{ className?: string; style?: React.CSSProperties }> {
  return ICON_MAP.get(iconId) ?? Sparkles;
}
