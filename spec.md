- text field to enter api key (collapsed by default)
- viewport to show camera
- 1 button to capture img
- send image to OpenAI transcribing the image.
- send text to OpenAI to use the text-to-voice capabilities + play the sound


# OpenAI API React App - Vision & Text-to-Speech Guide

## Installation

First, install the OpenAI SDK:

```bash
npm install openai
```

## Key Code Snippets

### 1. Initialize OpenAI Client

```javascript
import OpenAI from 'openai';

// Initialize the client with the API key
const openai = new OpenAI({
  apiKey: apiKey, // Pass the API key from your state
  dangerouslyAllowBrowser: true // Required for browser usage
});
```

### 2. Capture Image and Convert to Base64

```javascript
// Function to capture image from video/canvas and convert to base64
const captureImage = () => {
  const video = videoRef.current;
  const canvas = canvasRef.current;
  const context = canvas.getContext('2d');
  
  // Set canvas dimensions to match video
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  
  // Draw video frame to canvas
  context.drawImage(video, 0, 0);
  
  // Convert to base64
  const base64Image = canvas.toDataURL('image/jpeg').split(',')[1];
  return base64Image;
};
```

### 3. Send Image to OpenAI Vision API

```javascript
const analyzeImage = async (base64Image) => {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // or "gpt-4-turbo" for vision capabilities
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Describe what you see in this image in detail."
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`,
                detail: "auto" // Can be "low", "high", or "auto"
              }
            }
          ]
        }
      ],
      max_tokens: 1000
    });
    
    return response.choices[0].message.content;
  } catch (error) {
    console.error('Error analyzing image:', error);
    throw error;
  }
};
```

### 4. Text-to-Speech API

```javascript
const textToSpeech = async (text) => {
  try {
    const response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'tts-1', // or 'tts-1-hd' for higher quality
        input: text,
        voice: 'alloy', // Options: alloy, echo, fable, onyx, nova, shimmer
        response_format: 'mp3',
        speed: 1.0 // 0.25 to 4.0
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
```

### 5. Complete React Component Structure

```jsx
import React, { useState, useRef, useEffect } from 'react';
import OpenAI from 'openai';

function VisionToSpeechApp() {
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [transcription, setTranscription] = useState('');
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  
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
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, []);
  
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
      const imageDescription = await analyzeImage(base64Image);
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
            placeholder="Enter your OpenAI API key"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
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

export default VisionToSpeechApp;
```

## Important Notes

### API Key Security
- **Never hardcode API keys** in production code
- Use environment variables or secure backend proxy
- The `dangerouslyAllowBrowser: true` flag is required for browser usage but should be avoided in production

### Vision API Details
- Supported models with vision: `gpt-4o`, `gpt-4o-mini`, `gpt-4-turbo`
- Image formats: JPEG, PNG, GIF, WebP
- Max image size: 20MB
- The `detail` parameter controls token usage:
  - `"low"`: Lower resolution (512x512), cheaper
  - `"high"`: Higher resolution, more detailed analysis
  - `"auto"`: Let the model decide

### Text-to-Speech Voices
- **alloy**: Neutral and balanced
- **echo**: Male voice
- **fable**: British accent
- **onyx**: Deep male voice
- **nova**: Female voice
- **shimmer**: Female voice

### Audio Formats
The TTS API supports these formats:
- `mp3` (default)
- `opus`
- `aac`
- `flac`
- `wav`
- `pcm`

### Rate Limits
- Be aware of OpenAI's rate limits
- TTS has a limit of 3 requests per minute for free tier
- Vision API pricing is based on image tokens

### Error Handling
Always implement proper error handling for:
- Camera access denied
- Network errors
- API rate limits
- Invalid API key
- Image processing errors

## Alternative: Using Streaming for TTS

For real-time audio streaming (to start playing before full generation):

```javascript
const streamTextToSpeech = async (text) => {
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
      stream: true
    })
  });
  
  const reader = response.body.getReader();
  const chunks = [];
  
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  
  const audioBlob = new Blob(chunks, { type: 'audio/mpeg' });
  const audioUrl = URL.createObjectURL(audioBlob);
  const audio = new Audio(audioUrl);
  audio.play();
};
```

## CSS Styling Suggestion

```css
.app {
  max-width: 600px;
  margin: 0 auto;
  padding: 20px;
}

.api-key-section {
  margin-bottom: 20px;
}

.api-key-section input {
  width: 100%;
  padding: 10px;
  margin-top: 10px;
}

.camera-container {
  position: relative;
  width: 100%;
  max-width: 500px;
  margin: 0 auto 20px;
}

.camera-container video {
  width: 100%;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
}

.capture-button {
  width: 100%;
  padding: 15px;
  font-size: 18px;
  background-color: #10a37f;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.3s;
}

.capture-button:hover:not(:disabled) {
  background-color: #0d8f6f;
}

.capture-button:disabled {
  background-color: #ccc;
  cursor: not-allowed;
}

.transcription {
  margin-top: 20px;
  padding: 15px;
  background-color: #f5f5f5;
  border-radius: 8px;
}
```

This should give you everything you need to build your React app with OpenAI's vision and text-to-speech capabilities!

