import React, { useState, useRef, useEffect } from 'react';
import OpenAI from 'openai';
import './App.css';

function App() {
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [transcription, setTranscription] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Cookie helper functions
  const setCookie = (name: string, value: string, days: number = 30) => {
    const expires = new Date();
    expires.setTime(expires.getTime() + (days * 24 * 60 * 60 * 1000));
    document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/`;
  };

  const getCookie = (name: string): string => {
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for(let i = 0; i < ca.length; i++) {
      let c = ca[i];
      while (c.charAt(0) === ' ') c = c.substring(1, c.length);
      if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
    }
    return '';
  };

  // Load API key from cookies on mount
  useEffect(() => {
    const savedApiKey = getCookie('openai_api_key');
    if (savedApiKey) {
      setApiKey(savedApiKey);
    }
  }, []);

  // Save API key to cookies when it changes
  const handleApiKeyChange = (newApiKey: string) => {
    setApiKey(newApiKey);
    if (newApiKey) {
      setCookie('openai_api_key', newApiKey);
    }
  };
  
  // Initialize camera
  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' } 
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error('Error accessing camera:', error);
      }
    };
    
    startCamera();
    
    // Cleanup
    return () => {
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, []);
  
  // Function to capture image from video/canvas and convert to base64
  const captureImage = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return '';
    
    const context = canvas.getContext('2d');
    if (!context) return '';
    
    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // Draw video frame to canvas
    context.drawImage(video, 0, 0);
    
    // Convert to base64
    const base64Image = canvas.toDataURL('image/jpeg').split(',')[1];
    return base64Image;
  };

  const analyzeImage = async (base64Image: string, openai: OpenAI) => {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Transcribe the text you see exactly. Keep it verbatim. Do not include any other text or comments."
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:image/jpeg;base64,${base64Image}`,
                  detail: "auto"
                }
              }
            ]
          }
        ],
        max_tokens: 1000
      });
      
      return response.choices[0].message.content || '';
    } catch (error) {
      console.error('Error analyzing image:', error);
      throw error;
    }
  };

  const textToSpeech = async (text: string) => {
    try {
      const response = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'tts-1',
          input: text,
          voice: 'alloy',
          response_format: 'mp3',
          speed: 1.0
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      // Convert response to blob for audio playback
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      
      // Play the audio
      const audio = new Audio(audioUrl);
      await audio.play();
      
      return audioUrl;
    } catch (error) {
      console.error('Error generating speech:', error);
      throw error;
    }
  };
  
  const handleCapture = async () => {
    if (!apiKey) {
      alert('Please enter your OpenAI API key');
      return;
    }
    
    setIsLoading(true);
    
    try {
      // Capture image
      const base64Image = captureImage();
      
      // Initialize OpenAI client
      const openai = new OpenAI({
        apiKey: apiKey,
        dangerouslyAllowBrowser: true
      });
      
      // Analyze image
      const imageDescription = await analyzeImage(base64Image, openai);
      setTranscription(imageDescription);
      
      // Convert to speech and play
      await textToSpeech(imageDescription);
      
    } catch (error) {
      console.error('Error:', error);
      alert('An error occurred. Check the console for details.');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="app">
      {/* API Key Input (Collapsible) */}
      <div className="api-key-section">
        <button onClick={() => setShowApiKey(!showApiKey)}>
          {showApiKey ? 'Hide' : 'Show'} API Key Input
        </button>
        {showApiKey && (
          <input
            type="password"
            placeholder="Enter your OpenAI API key (will be saved for 30 days)"
            value={apiKey}
            onChange={(e) => handleApiKeyChange(e.target.value)}
          />
        )}
      </div>
      
      {/* Camera Viewport */}
      <div className="camera-container">
        <video ref={videoRef} autoPlay playsInline />
        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </div>
      
      {/* Capture Button */}
      <button 
        onClick={handleCapture} 
        disabled={isLoading}
        className="capture-button"
      >
        {isLoading ? 'Processing...' : 'Capture & Analyze'}
      </button>
      
      {/* Transcription Display */}
      {transcription && (
        <div className="transcription">
          <h3>Image Description:</h3>
          <p>{transcription}</p>
        </div>
      )}
    </div>
  );
}

export default App;
