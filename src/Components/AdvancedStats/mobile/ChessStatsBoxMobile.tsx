import RivalBox from '../StatBoxes/RivalBox';
import ChildBox from '../StatBoxes/ChildBox';
import ParentBox from '../StatBoxes/ParentBox';
import LosingStreakBox from '../StatBoxes/LosingStreakBox';
import BestWinBox from '../StatBoxes/BestWinBox';
import WorstLossBox from '../StatBoxes/WorstLossBox';
import WinStreakBox from '../StatBoxes/WinStreakBox';
import DedicationBox from '../StatBoxes/DedicationBox';
import NemesisBox from '../StatBoxes/NemesisBox';
import VictimBox from '../StatBoxes/VictimBox';
import type { ChessGame } from '../types';
import styles from '../styles/ChessStatsBoxMobile.module.css';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WrappedService } from '../../../lib/services/WrappedService';
import ChessStatsBoxMobileSkeleton from './ChessStatsBoxMobileSkeleton';
import { FeedbackButtonMobile } from '../../Feedback/FeedbackButtonMobile';
import { FeedbackModal } from '../../Feedback/FeedbackModal';
import { submitFeedback } from '../../../lib/services/feedbackService';

interface ChessStatsBoxMobileProps {
  games: ChessGame[];
  currentRating: number;
  username?: string;
}

export default function ChessStatsBoxMobile({ games, username }: ChessStatsBoxMobileProps) {
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);

  // Show skeleton if games array is empty or undefined
  if (!games || games.length === 0) {
    return <ChessStatsBoxMobileSkeleton />;
  }

  const handleFeedbackSubmit = async (feedback: string) => {
    await submitFeedback(feedback);
  };

  return (
    <div className={styles.mobileContainer}>
      <div className={styles.statboxes}>
        <RivalBox games={games} />
        <NemesisBox games={games} />
        <VictimBox games={games} />
        <DedicationBox games={games} />
        <BestWinBox games={games} />
        <WorstLossBox games={games} />
        <WinStreakBox games={games} />
        <LosingStreakBox games={games} />
        <ChildBox games={games} />
        <ParentBox games={games} />
      </div>
      
      {username && (
        <div className={styles.feedbackContainer}>
          <Link to={`/profile/${username}/wrapped`} className="wrapped-entry-mobile">
            <span aria-hidden="true">♞</span> Your {WrappedService.defaultYear()} Wrapped
          </Link>
        </div>
      )}

      <div className={styles.feedbackContainer}>
        <FeedbackButtonMobile onClick={() => setIsFeedbackModalOpen(true)} />
      </div>
      
      <FeedbackModal
        isOpen={isFeedbackModalOpen}
        onClose={() => setIsFeedbackModalOpen(false)}
        onSubmit={handleFeedbackSubmit}
      />
    </div>
  );
}
