import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Alert, Image } from 'react-bootstrap';












import allCountries from '../all.json';

// Utility to pick N random distinct items from an array
const getRandomItems = (arr, n) => {
  const result = [];
  const taken = new Set();
  while (result.length < n && result.length < arr.length) {
    const idx = Math.floor(Math.random() * arr.length);
    if (!taken.has(idx)) {
      taken.add(idx);
      result.push(arr[idx]);
    }
  }
  return result;
};

const GameModal = ({ show, onHide }) => {
  const [mode, setMode] = useState('flagToName'); // or 'nameToFlag'
  const [targetCountry, setTargetCountry] = useState(null);
  const [options, setOptions] = useState([]);
  const [guess, setGuess] = useState('');
  const [result, setResult] = useState(null);

  // Initialize a new round
  const startRound = () => {
    const country = allCountries[Math.floor(Math.random() * allCountries.length)];
    setTargetCountry(country);
    const opt = getRandomItems(allCountries, 4);
    // Ensure the correct answer is included
    if (!opt.find(c => c.name.common === country.name.common)) {
      opt[Math.floor(Math.random() * opt.length)] = country;
    }
    setOptions(opt);
    setGuess('');
    setResult(null);
  };

  useEffect(() => {
    if (show) {
      startRound();
    }
  }, [show]);

  const handleCheck = () => {
    if (!guess) return;
    const correct = mode === 'flagToName'
      ? guess === targetCountry.name.common
      : guess === targetCountry.flags.png;
    setResult(correct);
    if (correct) {
      // after a short delay, start a new round and clear result
      setTimeout(() => {
        startRound();
        setResult(null);
      }, 1200);
    }
  };

  const toggleMode = () => {
    setMode(prev => (prev === 'flagToName' ? 'nameToFlag' : 'flagToName'));
    startRound();
  };

  if (!targetCountry) return null;

  return (
    <Modal show={show} onHide={onHide} centered size="lg">
      <Modal.Header closeButton>
        <Modal.Title>Country Guessing Game</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <Button variant="secondary" onClick={toggleMode}>
            Switch to {mode === 'flagToName' ? 'Name → Flag' : 'Flag → Name'}
          </Button>
          <Button variant="outline-primary" onClick={startRound}>
            New Challenge
          </Button>
        </div>
        {mode === 'flagToName' ? (
          <div className="text-center mb-3">
            <Image src={targetCountry.flags.png} alt="Country flag" fluid style={{ maxHeight: '150px' }} />
            <p className="mt-2">Which country does this flag belong to?</p>
            <Form.Control as="select" value={guess} onChange={e => setGuess(e.target.value)}>
                <option value="">Select country</option>
                {options.map(c => (
                  <option key={c.cca3} value={c.name.common}>{c.name.common}</option>
                ))}
            </Form.Control>
          </div>
        ) : (
          <div className="text-center mb-3">
            <h4>{targetCountry.name.common}</h4>
            <p>Select the correct flag for this country.</p>
            <Form.Group>
              {options.map(c => (
                <Form.Check
                  key={c.cca3}
                  type="radio"
                  name="flagOption"
                  id={`flag-${c.cca3}`}
                  label={<Image src={c.flags.png} alt={c.name.common} thumbnail style={{ maxHeight: '80px' }} />}
                  value={c.flags.png}
                  checked={guess === c.flags.png}
                  onChange={e => setGuess(e.target.value)}
                />
              ))}
            </Form.Group>
          </div>
        )}
        {result !== null && (
          <Alert variant={result ? 'success' : 'danger'} className="mt-3">
            {result ? 'Correct! 🎉' : 'Incorrect, try again.'}
          </Alert>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="primary" onClick={handleCheck} disabled={!guess}>
          Check Answer
        </Button>
        <Button variant="secondary" onClick={onHide}>Close</Button>
      </Modal.Footer>
    </Modal>
  );
};

export default GameModal;
