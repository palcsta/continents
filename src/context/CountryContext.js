import React, { createContext, useState, useEffect, useRef, useContext } from 'react';
import { countriesService } from '../services/countriesService';
import { relService } from '../services/relService';
import { getBlocsService } from '../services/blocService';
import { getNewColor } from '../utils/formatters';

const CountryContext = createContext();

export const CountryProvider = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState([]);
  const [mapColor, setMapColor] = useState([]);
  const [countries, setCountries] = useState([]);
  const [showDetail, setShowDetail] = useState(null);
  const [user, setUser] = useState(null);
  const [blocs, setBlocs] = useState([]);
  const [religions, setReligions] = useState([]);
  const [mode, setMode] = useState(true);
  const [background, setBackground] = useState("white");
  const [loggingIn, setLoggingIn] = useState(true);
  const [mobileView, setMobileView] = useState(false);

  // Initialize view and theme based on device/system preference
  useEffect(() => {
    // Detect mobile device
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;
    setMobileView(isMobile);

    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const updateTheme = (isDark) => {
      setMode(!isDark);
      setBackground(isDark ? "black" : "white");
    };

    updateTheme(query.matches);

    const handler = (e) => updateTheme(e.matches);
    query.addEventListener('change', handler);
    return () => query.removeEventListener('change', handler);
  }, []);

  // Fetch initial data
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [countriesData, religionsData] = await Promise.all([
          countriesService(),
          relService()
        ]);
        
        if (!countriesData || countriesData.length === 0) {
          throw new Error("API failed and no local backup available.");
        }
        
        setCountries(Array.isArray(countriesData) ? countriesData : []);
        setReligions(Array.isArray(religionsData) ? religionsData : []);
      } catch (err) {
        console.error("Error fetching initial data:", err);
        setError(err.message || "An unexpected error occurred.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const updateBlocList = () => {
    if (user) {
      getBlocsService(`bearer ${user.token}`).then(res => setBlocs(res));
    }
  };

  const selectOne = (id) => {
    const lowerId = id.toLowerCase();
    if (selected.includes(lowerId)) {
      setMapColor([...mapColor.filter(c => c.id !== lowerId), { id: lowerId, color: getNewColor() }]);
    } else {
      setSelected([...selected, lowerId]);
      setMapColor([...mapColor, { id: lowerId, color: getNewColor() }]);
    }
    setShowDetail(lowerId);
  };

  const deselectOne = (id) => {
    const lowerId = id.toLowerCase();
    if (showDetail === lowerId) setShowDetail(null);
    setSelected(selected.filter(c => c !== lowerId));
    setMapColor(mapColor.filter(c => c.id !== lowerId));
  };

  const selectMany = (ids) => {
    const lowerIds = ids.map(id => id.toLowerCase());
    const ourColor = getNewColor();
    const newColors = lowerIds.map(id => ({ id, color: ourColor }));
    
    setSelected([...selected.filter(s => !lowerIds.includes(s)), ...lowerIds]);
    setMapColor([...mapColor.filter(c => !lowerIds.includes(c.id)), ...newColors]);
  };

  const clickOne = (clickedId) => {
    // while a game round is running the map answers the quiz instead of selecting
    if (processMapClick(clickedId)) return;
    const lowerId = clickedId.toLowerCase();
    if (selected.includes(lowerId)) {
      if (showDetail === lowerId) setShowDetail(null);
      setSelected(selected.filter(c => c !== lowerId));
      setMapColor(mapColor.filter(c => c.id !== lowerId));
    } else {
      setSelected([...selected, lowerId]);
      setMapColor([...mapColor, { id: lowerId, color: getNewColor() }]);
      setShowDetail(lowerId);
    }
  };

  const changeMode = () => {
    const newMode = !mode;
    setMode(newMode);
    setBackground(newMode ? "white" : "black");
  };

  const toggleMobileView = () => {
    setMobileView(prev => !prev);
  };

  const clearMap = () => {
    setShowDetail(null);
    setSelected([]);
    setMapColor([]);
  };

  // ---- Guessing game ------------------------------------------------------
  // Two directions:
  //   'flagToMap'  -> a flag is shown, the player clicks its country on the map
  //   'mapToFlag'  -> a country is highlighted on the map, the player picks its flag
  const GAME_GREEN = '#2ecc71';
  const GAME_RED = '#e74c3c';
  const GAME_GOLD = '#f1c40f';

  const [gameActive, setGameActive] = useState(false);
  const [gameMode, setGameMode] = useState('flagToMap');
  const [gameTargetId, setGameTargetId] = useState(null);
  const [gameResult, setGameResult] = useState(null);
  const [gameLastClick, setGameLastClick] = useState(null);
  const [gameScore, setGameScore] = useState({ correct: 0, wrong: 0 });
  // mirror of the round in a ref, so map click handlers (which are re-attached
  // only when colors/details change) always read the current round
  const gameRef = useRef({ active: false, mode: 'flagToMap', target: null });

  const startGameRound = (targetId, mode = 'flagToMap') => {
    const lower = (targetId || '').toLowerCase();
    gameRef.current = { active: true, mode, target: lower };
    setGameActive(true);
    setGameMode(mode);
    setGameTargetId(lower);
    setGameResult(null);
    setGameLastClick(null);
    // every round starts from a clean map
    setSelected([]);
    setShowDetail(null);
    // in "map -> flag" rounds the target country is painted gold as the prompt
    setMapColor(mode === 'mapToFlag' && lower ? [{ id: lower, color: GAME_GOLD }] : []);
  };

  const endGameRound = () => {
    gameRef.current = { ...gameRef.current, active: false, target: null };
    setGameActive(false);
    setGameTargetId(null);
    setGameResult(null);
    setGameLastClick(null);
    clearMap();
  };

  const answerGame = (isCorrect, paintId) => {
    setGameResult(isCorrect);
    setGameScore(s => ({
      correct: s.correct + (isCorrect ? 1 : 0),
      wrong: s.wrong + (isCorrect ? 0 : 1)
    }));
    if (paintId) {
      setMapColor(prev => [
        ...prev.filter(c => c.id !== paintId),
        { id: paintId, color: isCorrect ? GAME_GREEN : GAME_RED }
      ]);
      // reveal the country (name, flag, facts) once it has been found
      if (isCorrect) setShowDetail(paintId);
    }
    return isCorrect;
  };

  // returns true when a click was consumed by the game (i.e. normal map
  // selection must be skipped)
  const processMapClick = (clickedId) => {
    if (!gameRef.current.active) return false;
    const id = (clickedId || '').toLowerCase();
    // oceans/seas are never answers and must not be painted
    if (id.length !== 2) return true;
    if (gameRef.current.mode === 'flagToMap') {
      setGameLastClick(id);
      answerGame(id === gameRef.current.target, id);
    }
    // in 'mapToFlag' rounds the map only displays the prompt, answers are flags
    return true;
  };
  const value = {
    loading,
    error,
    countries,
    religions,
    selected,
    mapColor,
    showDetail,
    user,
    blocs,
    mode,
    background,
    loggingIn,
    mobileView,
    setUser,
    setLoggingIn,
    setShowDetail,
    setSelected,
    selectOne,
    deselectOne,
    selectMany,
    clickOne,
    gameActive,
    gameMode,
    gameTargetId,
    gameResult,
    gameLastClick,
    gameScore,
    startGameRound,
    endGameRound,
    answerGame,
    processMapClick,
    changeMode,
    toggleMobileView,
    clearMap,
    updateBlocList
  };

  return (
    <CountryContext.Provider value={value}>
      {children}
    </CountryContext.Provider>
  );
};

export const useCountry = () => {
  const context = useContext(CountryContext);
  if (!context) throw new Error('useCountry must be used within a CountryProvider');
  return context;
};
