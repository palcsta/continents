import React, { useState, useEffect } from 'react';
import { Button, Image } from 'react-bootstrap';
import { useCountry } from '../context/CountryContext';

// ---------------------------------------------------------------------------
// Country quiz, playable directly against the map.
//   Flag -> Map : a flag is shown, click its country on the map to answer
//   Map -> Flag : a country is highlighted (pulsing gold) on the map,
//                 click its flag in this panel to answer
// The panel is a floating HUD: its background lets clicks fall through to the
// map, so it never makes a country unclickable.
// ---------------------------------------------------------------------------

const GOOD = '#2ecc71';
const BAD = '#e74c3c';

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// 2-letter ids on the map are countries; everything else is an ocean
const getMapCountryIds = () => {
  const svg = document.querySelector('svg.mapHover');
  if (!svg) return new Set();
  return new Set(
    Array.from(svg.querySelectorAll('[id]'))
      .map(node => node.id)
      .filter(id => id.length === 2)
  );
};

const GameModal = ({ show, onHide }) => {
  const {
    countries,
    mobileView,
    gameActive,
    gameTargetId,
    gameResult,
    gameLastClick,
    gameScore,
    startGameRound,
    endGameRound,
    answerGame
  } = useCountry();

  const [mode, setMode] = useState('flagToMap');
  const [options, setOptions] = useState([]);
  const [wrongFlag, setWrongFlag] = useState(null);

  const target = (gameTargetId && countries && countries.length)
    ? countries.find(c => c.cca2.toLowerCase() === gameTargetId) : null;
  const lastClicked = (gameLastClick && countries && countries.length)
    ? countries.find(c => c.cca2.toLowerCase() === gameLastClick) : null;
  const wrongFlagCountry = (wrongFlag && countries && countries.length)
    ? countries.find(c => c.cca2.toLowerCase() === wrongFlag) : null;
  const targetFlag = target && target.flags ? (target.flags.png || target.flags.svg) : null;

  const startRound = (nextMode) => {
    const mapIds = getMapCountryIds();
    // only countries that actually exist as shapes on the map are playable
    const pool = (countries || []).filter(c => c.cca2 && mapIds.has(c.cca2.toLowerCase()));
    if (pool.length === 0) return;

    const picked = pool[Math.floor(Math.random() * pool.length)];
    const rest = pool.filter(c => c.cca3 !== picked.cca3);
    const opts = [picked];
    while (opts.length < 4 && rest.length > 0) {
      opts.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
    }

    setOptions(shuffle(opts));
    setWrongFlag(null);
    startGameRound(picked.cca2.toLowerCase(), nextMode);
  };

  // open -> first round, close -> clear the map and stop intercepting clicks
  useEffect(() => {
    if (show) {
      startRound(mode);
    } else if (gameActive) {
      endGameRound();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  // a solved round reveals the answer, then moves on automatically
  useEffect(() => {
    if (!show || gameResult !== true) return undefined;
    const timer = setTimeout(() => startRound(mode), 1700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, gameResult]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    startRound(nextMode);
  };

  const pickFlag = (c) => {
    // wrong guesses can be retried, a solved round waits for the next one
    if (!gameActive || gameResult === true) return;
    const isCorrect = c.cca2.toLowerCase() === gameTargetId;
    if (!isCorrect) setWrongFlag(c.cca2.toLowerCase());
    answerGame(isCorrect, isCorrect ? gameTargetId : null);
  };

  if (!show) return null;

  const solved = gameResult === true;
  const panelWidth = mobileView ? '190px' : '300px';
  const feedbackStyle = { marginTop: '6px', fontWeight: 'bold', textAlign: 'center' };

  return (
    <div style={{
      position: 'fixed',
      top: mobileView ? '8px' : '70px', // sits below the toolbar on desktop
      right: '8px',
      width: panelWidth,
      zIndex: 1050,
      pointerEvents: 'none'
    }}>
      <div style={{
        background: 'rgba(10, 16, 24, 0.86)',
        color: '#fff',
        border: '2px solid cyan',
        borderRadius: '8px',
        padding: '8px 10px',
        boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
        fontSize: mobileView ? '0.78rem' : '0.85rem',
        pointerEvents: 'none'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
          <b style={{ color: 'cyan' }}>Country Quiz</b>
          <span>{gameScore.correct}&#10003; / {gameScore.wrong}&#10007;</span>
        </div>

        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', margin: '7px 0' }}>
          <Button
            size="sm"
            variant={mode === 'flagToMap' ? 'info' : 'outline-info'}
            style={{ pointerEvents: 'auto' }}
            onClick={() => switchMode('flagToMap')}
          >Flag &#8594; Map</Button>
          <Button
            size="sm"
            variant={mode === 'mapToFlag' ? 'info' : 'outline-info'}
            style={{ pointerEvents: 'auto' }}
            onClick={() => switchMode('mapToFlag')}
          >Map &#8594; Flag</Button>
          <Button
            size="sm"
            variant="outline-light"
            style={{ pointerEvents: 'auto' }}
            onClick={() => startRound(mode)}
          >New</Button>
          <Button
            size="sm"
            variant="outline-danger"
            style={{ pointerEvents: 'auto', marginLeft: 'auto' }}
            onClick={onHide}
          >Close</Button>
        </div>

        {!target ? (
          <div style={{ ...feedbackStyle, color: '#ffd166' }}>
            No playable countries found on the map.
          </div>
        ) : mode === 'flagToMap' ? (
          <div style={{ textAlign: 'center' }}>
            {targetFlag && (
              <Image
                src={targetFlag}
                alt="Country flag"
                style={{
                  pointerEvents: 'auto',
                  maxHeight: mobileView ? '64px' : '96px',
                  marginBottom: '4px',
                  border: '1px solid #444',
                  borderRadius: '4px'
                }}
              />
            )}
            <div>Which country does this flag belong to?</div>
            <div style={{ color: 'cyan' }}>Click it on the map.</div>
          </div>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <div>
              Which flag belongs to the country{' '}
              <b style={{ color: '#f1c40f' }}>pulsing gold on the map</b>?
            </div>
          </div>
        )}

        {mode === 'mapToFlag' && target && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', marginTop: '7px' }}>
            {options.map(c => {
              const isTarget = c.cca2.toLowerCase() === gameTargetId;
              const isWrongPick = wrongFlag === c.cca2.toLowerCase();
              const border =
                solved && isTarget ? '2px solid ' + GOOD
                  : isWrongPick ? '2px solid ' + BAD
                    : '2px solid transparent';
              return (
                <button
                  key={c.cca3}
                  type="button"
                  onClick={() => pickFlag(c)}
                  disabled={solved}
                  title={c.name.common}
                  style={{
                    pointerEvents: 'auto',
                    background: 'rgba(255,255,255,0.08)',
                    borderRadius: '6px',
                    padding: '4px',
                    border: border,
                    cursor: solved ? 'default' : 'pointer',
                    opacity: isWrongPick && !solved ? 0.55 : 1
                  }}
                >
                  <Image
                    src={c.flags ? (c.flags.png || c.flags.svg) : ''}
                    alt={c.name.common}
                    style={{ width: '100%', height: mobileView ? '34px' : '46px', objectFit: 'contain' }}
                  />
                </button>
              );
            })}
          </div>
        )}

        {solved && target && (
          <div style={{ ...feedbackStyle, color: GOOD }}>
            Correct! &#127881; {target.name.common} {target.flag}
          </div>
        )}

        {gameResult === false && mode === 'flagToMap' && lastClicked && (
          <div style={{ ...feedbackStyle, color: BAD }}>
            &ldquo;{lastClicked.name.common}&rdquo; isn&rsquo;t it &mdash; keep looking.
          </div>
        )}

        {gameResult === false && mode === 'mapToFlag' && wrongFlagCountry && (
          <div style={{ ...feedbackStyle, color: BAD }}>
            Not {wrongFlagCountry.name.common}&rsquo;s flag &mdash; try again.
          </div>
        )}
      </div>
    </div>
  );
};

export default GameModal;
