import { useNavigate } from 'react-router-dom';
import InputUserName from '../Components/InputUserName/InputUserName';
import { checkUsername } from '../lib/utils/isValidUsername';

export default function LandingPage() {
    const navigate = useNavigate();

    const handleUserSubmit = async (rawName: string) => {
        // Phones often add a trailing space; Chess.com rejects it.
        const userName = rawName.trim();
        if (!userName) return;
        
        const notFound = () => navigate(`/error?username=${encodeURIComponent(userName)}&message=${encodeURIComponent('User not found')}&suggestion=${encodeURIComponent("This username doesn't exist in the Chess.com database. Please check the spelling and try again.")}`);
        const unreachable = () => navigate(`/error?username=${encodeURIComponent(userName)}&message=${encodeURIComponent("Couldn't reach Chess.com")}&suggestion=${encodeURIComponent("Chess.com didn't answer just now. Please try again in a moment.")}`);

        const result = await checkUsername(userName);
        if (result === 'exists') navigate(`/profile/${userName}`);
        else if (result === 'missing') notFound();
        else unreachable();
    };

    return (
      <div className="landing-page">
        <div className="landing-container">
          <InputUserName 
            className="input" 
            onSubmit={handleUserSubmit}
          />
        </div>
      </div>
    );
}