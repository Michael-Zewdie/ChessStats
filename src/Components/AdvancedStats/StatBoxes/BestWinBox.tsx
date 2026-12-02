import { useMemo, useState } from 'react';
import type { ChessGame } from '../types';
import { BestWinService } from '../../../lib/services/FunStats/BestWinService';
import styles from '../styles/StatBox.module.css';
import StatExplainer from '../StatExplainer';

interface BestWinBoxProps {
  games: ChessGame[];
}

const gameLink = {
  color: '#10b981',
  textDecoration: 'none',
  fontSize: 'inherit',
  fontWeight: '600',
  padding: '0',
  border: 'none',
  borderRadius: '0',
  display: 'inline',
  transition: 'all 0.2s ease',
  backgroundColor: 'transparent'
} as const;

export default function BestWinBox({ games }: BestWinBoxProps) {
  const bestWin = useMemo(() => BestWinService.findBestWin(games), [games]);
  const [showTooltip, setShowTooltip] = useState(false);
  
  return (
    <div 
      className={styles.container}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <StatExplainer
        title="Best Win Stat Explained"
        emoji="🏆"
        description="Your best win is the highest-rated opponent you've ever beaten."
        calculation="How it's calculated:"
        details="• Looks at every win, in every time control<br/>• Picks the opponent with the highest rating at the time<br/>• Skips games your opponent abandoned"
        showWhenVisible={showTooltip}
      />
      <div className={styles.emoji}>🏆</div>
      <div className={styles.label}>Best Win</div>
      <div className={styles.displayText}>
        {!showTooltip ? (
          bestWin ? bestWin.opponent : 'None'
        ) : (
          bestWin?.gameUrl ? (
            <a 
              href={bestWin.gameUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              style={gameLink}
              onMouseEnter={(e) => Object.assign(e.currentTarget.style, {
                color: '#ffffff',
                textShadow: '0 0 8px #10b981'
              })}
              onMouseLeave={(e) => Object.assign(e.currentTarget.style, {
                color: '#10b981',
                textShadow: 'none'
              })}
            >
              🏆 View Game
            </a>
          ) : (
            'None'
          )
        )}
      </div>
      {showTooltip && (
        <div className={styles.tooltip}>
          <div className={styles.tooltipTitle}>
            Best Win
          </div>
          {bestWin ? (
            <div className={styles.tooltipOpponent}>
              You beat {bestWin.opponent}, rated {bestWin.opponentRating}, in {bestWin.timeClass} when you were rated {bestWin.userRating}
            </div>
          ) : (
            <div style={{ color: '#9ca3af', fontSize: '0.75rem', textAlign: 'center' }}>
              No wins found yet
            </div>
          )}
          <div className={styles.tooltipArrow} />
        </div>
      )}
    </div>
  );
}