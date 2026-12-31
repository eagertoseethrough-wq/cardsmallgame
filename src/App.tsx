import { useCallback, useState } from 'react';
import { GameBoard } from './components/GameBoard';
import { GameOverModal } from './components/GameOverModal';
import { RulesDeckModal } from './components/RulesDeckModal';
import { TitleScreen } from './components/TitleScreen';
import { createInitialGame } from './engine/gameEngine';
import type { Difficulty, GameOptions, GameState } from './engine/types';
import { sfx } from './utils/audio';

const DEFAULT_OPTIONS: GameOptions = {
  difficulty: 'standard',
  attackImmediate: true,
  startingPlayer: 'player',
};

export default function App() {
  const [options, setOptions] = useState<GameOptions>(DEFAULT_OPTIONS);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(() => sfx.isMuted());

  const handleToggleMute = useCallback(() => {
    const next = sfx.toggleMute();
    setMuted(next);
  }, []);

  const handleChangeDifficulty = useCallback((difficulty: Difficulty) => {
    sfx.click();
    setOptions((prev) => ({ ...prev, difficulty }));
  }, []);

  const handleChangeAttackImmediate = useCallback((attackImmediate: boolean) => {
    sfx.click();
    setOptions((prev) => ({ ...prev, attackImmediate }));
  }, []);

  const handleStart = useCallback(() => {
    sfx.playCard();
    const { state } = createInitialGame(options);
    setGameState(state);
  }, [options]);

  const handleRestart = useCallback(() => {
    sfx.playCard();
    const { state } = createInitialGame(options);
    setGameState(state);
  }, [options]);

  const handleBackToTitle = useCallback(() => {
    sfx.click();
    setGameState(null);
  }, []);

  return (
    <>
      {gameState === null ? (
        <TitleScreen
          options={options}
          muted={muted}
          onChangeDifficulty={handleChangeDifficulty}
          onChangeAttackImmediate={handleChangeAttackImmediate}
          onToggleMute={handleToggleMute}
          onOpenRules={() => {
            sfx.click();
            setRulesOpen(true);
          }}
          onStart={handleStart}
        />
      ) : (
        <>
          <GameBoard
            state={gameState}
            muted={muted}
            onUpdateState={setGameState}
            onToggleMute={handleToggleMute}
            onOpenRules={() => {
              sfx.click();
              setRulesOpen(true);
            }}
            onRestart={handleRestart}
            onBackToTitle={handleBackToTitle}
          />
          <GameOverModal
            state={gameState}
            onRestart={handleRestart}
            onBackToTitle={handleBackToTitle}
          />
        </>
      )}

      <RulesDeckModal
        open={rulesOpen}
        onClose={() => {
          sfx.click();
          setRulesOpen(false);
        }}
      />
    </>
  );
}
