const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = new SpeechRecognition();
recognition.continuous = true;
recognition.interimResults = true;

const displayArea = document.getElementById('display-area');
const interimArea = document.getElementById('interim-area');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const micSelect = document.getElementById('mic-select');
const langSelect = document.getElementById('lang-select');
const vuBar = document.getElementById('vu-bar');

let fullTranscript = "";
let audioContext, analyser, microphone, scriptProcessor;

// --- 核心函式：點擊「開始」才執行這一切 ---
async function startSystem() {
    try {
        // 1. 取得麥克風串流
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        // 2. 取得並更新麥克風選單
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter(d => d.kind === 'audioinput');
        
        micSelect.innerHTML = ''; // 清空讀取中
        audioInputs.forEach(d => {
            const opt = document.createElement('option');
            opt.value = d.deviceId;
            opt.text = d.label || `麥克風 ${micSelect.length + 1}`;
            micSelect.appendChild(opt);
        });

        // 3. 啟動音量條
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        microphone = audioContext.createMediaStreamSource(stream);
        scriptProcessor = audioContext.createScriptProcessor(2048, 1, 1);
        
        microphone.connect(analyser);
        analyser.connect(scriptProcessor);
        scriptProcessor.connect(audioContext.destination);

        scriptProcessor.onaudioprocess = () => {
            const data = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(data);
            const avg = data.reduce((a, b) => a + b) / data.length;
            vuBar.style.width = Math.min(avg * 4, 100) + "%";
        };

        // 4. 啟動語音辨識
        recognition.lang = langSelect.value;
        recognition.start();
        
        // 5. 切換按鈕狀態
        startBtn.disabled = true;
        stopBtn.disabled = false;
        console.log("系統已啟動");

    } catch (e) {
        console.error("啟動失敗:", e);
        alert("無法啟動：請確認麥克風已插好，並在瀏覽器允許權限。");
    }
}

// --- 辨識結果處理 ---
// --- 優化：極速辨識顯示 ---
recognition.onresult = (event) => {
    let interimText = "";
    
    for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript.trim();
        
        if (result.isFinal) {
            // 當句子正式結束時
            displayArea.innerText = text; 
            fullTranscript += text + "\n";
            interimArea.innerText = ""; 
        } else {
            // 【關鍵修改】正在講話時，立刻把字塞進 displayArea，不要等！
            // 這樣你一開口，字就會馬上跳出來，而不是等講完才跳
            interimText = text;
            displayArea.innerText = interimText; 
        }
    }
    // 讓暫存區保持同步（金色字體的部分）
    interimArea.innerText = interimText;
};

// --- 按鈕事件 ---
startBtn.onclick = startSystem;

stopBtn.onclick = () => {
    recognition.stop();
    startBtn.disabled = false;
    stopBtn.disabled = true;
    if (audioContext) audioContext.close();
};

document.getElementById('clear-btn').onclick = () => {
    displayArea.innerText = "";
    interimArea.innerText = "";
};

// 斷線自動重連
recognition.onend = () => {
    if (startBtn.disabled) recognition.start();
};