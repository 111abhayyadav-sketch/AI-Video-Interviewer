// ==========================================
// AI VIDEO INTERVIEWER - COMPLETE SCRIPT
// ==========================================
// Camera and Recording Variables
let candidatePieChart = null;
let cameraStream = null;
let mediaRecorder = null;
let recordedChunks = [];
let latestEvaluation = "";
// HR Interview Variables
let hrInterviewDetails = {};
let hrQuestionHistory = [];
let hrQuestionCount = 0;
let hrAnswerCount = 0;
let hrInterviewRecords = [];
// ==========================================
// CAMERA AND MICROPHONE
// ==========================================
async function startCamera() {
    const status = document.getElementById("cameraStatus");

    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true
        });

        const video = document.getElementById("video");

        video.srcObject = cameraStream;
        video.muted = true;
        video.playsInline = true;

        await video.play();

        status.innerText = "Camera and Microphone are running!";

    } catch (error) {
        status.innerText = "Camera/Microphone error: " + error.message;
        console.error(error);
    }
}


// Stop Camera
function stopCamera() {

    if (mediaRecorder && mediaRecorder.state === "recording") {
        stopRecording();
    }

    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;

        document.getElementById("video").srcObject = null;

        document.getElementById("cameraStatus").innerText =
            "Camera and Microphone stopped.";
    }
}


// ==========================================
// VIDEO AND AUDIO RECORDING
// ==========================================

function startRecording() {

    if (!cameraStream) {
        alert("Please start camera and microphone first!");
        return;
    }

    if (!window.MediaRecorder) {
        alert("Recording is not supported in this browser.");
        return;
    }

    const audioTracks = cameraStream.getAudioTracks();

    if (audioTracks.length === 0 || !audioTracks[0].enabled) {
        alert("Microphone not available. Check microphone permission.");
        return;
    }

    recordedChunks = [];

    try {
        let options = {};

        const supportedTypes = [
            "video/webm;codecs=vp9,opus",
            "video/webm;codecs=vp8,opus",
            "video/webm"
        ];

        for (const type of supportedTypes) {
            if (MediaRecorder.isTypeSupported(type)) {
                options.mimeType = type;
                break;
            }
        }

        mediaRecorder = new MediaRecorder(cameraStream, options);

        mediaRecorder.ondataavailable = function(event) {
            if (event.data && event.data.size > 0) {
                recordedChunks.push(event.data);
            }
        };

        mediaRecorder.onerror = function(event) {
            document.getElementById("recordingStatus").innerText =
                "Recording error: " + event.error.message;
        };

        mediaRecorder.onstop = function() {

            const mimeType = mediaRecorder.mimeType || "video/webm";

            const videoBlob = new Blob(recordedChunks, {
                type: mimeType
            });

            const videoURL = URL.createObjectURL(videoBlob);

            const downloadLink = document.getElementById("downloadLink");

            downloadLink.href = videoURL;
            downloadLink.download = "interview-recording.webm";
            downloadLink.style.display = "block";
            downloadLink.innerText = "Download Interview Recording";

            const preview = document.getElementById("recordedVideo");

            preview.src = videoURL;
            preview.controls = true;

            document.getElementById("recordingStatus").innerText =
                "Recording completed! Video and audio are ready.";
        };

        mediaRecorder.start(1000);

        document.getElementById("recordingStatus").innerText =
            "Recording video and voice...";

    } catch (error) {
        alert("Recording error: " + error.message);
        console.error(error);
    }
}


// Stop Recording
function stopRecording() {

    if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();

        document.getElementById("recordingStatus").innerText =
            "Preparing your recording...";
    } else {
        alert("No recording is running!");
    }
}


// ==========================================
// NORMAL INTERVIEW QUESTIONS
// ==========================================

const interviewQuestions = [
    "Tell me about yourself.",
    "Why do you want to become a software developer?",
    "What is Python?",
    "What is the difference between List and Tuple?",
    "What are the advantages of Artificial Intelligence?",
    "Explain your final year project.",
    "What are your strengths and weaknesses?",
    "Where do you see yourself in five years?"
];

let currentQuestionIndex = 0;
let candidateAnswers = [];


// Next Normal Interview Question
function nextQuestion() {

    const answerInput = document.getElementById("answer");
    const answer = answerInput.value.trim();

    if (answer === "") {
        alert("Please enter your answer first!");
        return;
    }

    candidateAnswers.push({
        question: interviewQuestions[currentQuestionIndex],
        answer: answer
    });

    currentQuestionIndex++;

    if (currentQuestionIndex >= interviewQuestions.length) {

        document.getElementById("questionText").innerText =
            "Congratulations! Your interview is completed!";

        document.getElementById("questionNumber").innerText =
            "Interview Completed";

        answerInput.style.display = "none";

        document.getElementById("questionStatus").innerText =
            "Saving your answers...";

        const nextButton = document.getElementById("nextQuestion");

        if (nextButton) {
            nextButton.style.display = "none";
        }

        fetch("/save_answers", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                answers: candidateAnswers
            })
        })
        .then(response => response.json())
        .then(data => {
            document.getElementById("questionStatus").innerText =
                data.message || "Answers saved successfully!";
        })
        .catch(error => {
            document.getElementById("questionStatus").innerText =
                "Error saving answers!";
            console.error(error);
        });

        return;
    }

    document.getElementById("questionNumber").innerText =
        "Question " + (currentQuestionIndex + 1);

    document.getElementById("questionText").innerText =
        interviewQuestions[currentQuestionIndex];

    answerInput.value = "";

    document.getElementById("questionStatus").innerText =
        "Answer saved! Please answer the next question.";
}


// ==========================================
// AI CHATBOT
// ==========================================

async function askAI() {

    const question = document.getElementById("aiQuestion").value.trim();
    const answerBox = document.getElementById("aiAnswer");

    if (!question) {
        answerBox.innerText = "Please enter a question!";
        return;
    }

    answerBox.innerText = "AI is thinking...";

    try {
        const response = await fetch("/ask_ai", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                question: question
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Something went wrong");
        }

        answerBox.innerText = data.answer;

    } catch (error) {
        answerBox.innerText = "Error: " + error.message;
    }
}


// ==========================================
// NORMAL AI QUESTION GENERATION
// ==========================================

async function generateQuestion() {

    const role = document.getElementById("role").value.trim();

    const questionElement =
        document.getElementById("generatedQuestion");

    questionElement.innerText = "AI is generating your question...";

    try {
        const response = await fetch("/generate_question", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                role: role
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Question generation failed");
        }

        questionElement.innerText = data.question;

    } catch (error) {
        questionElement.innerText = "Error: " + error.message;
    }
}


// ==========================================
// HR INTERVIEW SETUP
// ==========================================

function startHRInterview() {

    const name =
        document.getElementById("candidateName").value.trim();

    const role =
        document.getElementById("hrRole").value.trim();

    const experience =
        document.getElementById("candidateExperience").value;

    const description =
        document.getElementById("jobDescription").value.trim();

    const status = document.getElementById("hrStatus");

    if (!name || !role || !description) {
        status.innerText =
            "Please enter candidate name, job position and job description!";
        return;
    }

    hrInterviewDetails = {
        candidateName: name,
        role: role,
        experience: experience,
        description: description
    };

    // Reset HR Interview
    hrQuestionHistory = [];
    hrQuestionCount = 0;
    hrAnswerCount = 0;
    hrInterviewRecords = [];
    latestEvaluation = "";

    // Reset HR question display
    document.getElementById("role").value = role;

    document.getElementById("generatedQuestion").innerText =
        "Preparing your interview...";

    document.getElementById("interviewAnswer").value = "";

    document.getElementById("evaluationResult").innerText = "";

    updateInterviewProgress();

    status.innerText = "HR Interview started! Preparing first question...";

    document.querySelector(".ai-interviewer").scrollIntoView({
        behavior: "smooth"
    });

    // Generate first question
    generateHRQuestion();
}


// ==========================================
// HR AI QUESTION GENERATION
// ==========================================

async function generateHRQuestion() {

    const status = document.getElementById("hrStatus");

    if (!hrInterviewDetails.candidateName) {
        status.innerText = "Please start HR Interview first!";
        return;
    }

    status.innerText = "AI is preparing a new interview question...";

    try {

        const response = await fetch("/hr_generate_question", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                candidateName: hrInterviewDetails.candidateName,
                role: hrInterviewDetails.role,
                experience: hrInterviewDetails.experience,
                description: hrInterviewDetails.description,
                previousQuestions: hrQuestionHistory
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Question generation failed");
        }

        const newQuestion = data.question.trim();

        if (!newQuestion) {
            throw new Error("AI returned an empty question");
        }

        document.getElementById("generatedQuestion").innerText =
            newQuestion;

        // Store question history
        hrQuestionHistory.push(newQuestion);

        hrQuestionCount++;

        // Clear previous answer and evaluation
        document.getElementById("interviewAnswer").value = "";
        document.getElementById("evaluationResult").innerText = "";

        updateInterviewProgress();

        status.innerText =
            "Question " + hrQuestionCount + " generated successfully!";

    } catch (error) {

        status.innerText = "Error: " + error.message;

    }
}


// ==========================================
// HR ANSWER EVALUATION
// ==========================================

async function evaluateAnswer() {

    const answer = document.getElementById("interviewAnswer").value.trim();
    const question = document.getElementById("generatedQuestion").innerText;
    const resultElement = document.getElementById("evaluationResult");

    if (!answer) {
        resultElement.innerText = "Please write candidate's answer first!";
        return;
    }

    if (!question || question.includes("Preparing")) {
        resultElement.innerText = "Please generate an interview question first!";
        return;
    }

    resultElement.innerText = "AI is evaluating candidate's answer...";

    try {

        let url = "/evaluate_answer";

        let requestData = {
            role: document.getElementById("role").value.trim(),
            question: question,
            answer: answer
        };

        if (hrInterviewDetails.candidateName) {

            url = "/hr_evaluate_answer";

            requestData = {
                candidateName: hrInterviewDetails.candidateName,
                role: hrInterviewDetails.role,
                experience: hrInterviewDetails.experience,
                description: hrInterviewDetails.description,
                question: question,
                answer: answer
            };
        }

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(requestData)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Evaluation failed");
        }

        const evaluation = data.evaluation;

        resultElement.innerText = evaluation;
        latestEvaluation = evaluation;

        // Save HR question, answer and evaluation
        if (hrInterviewDetails.candidateName) {

            const existingIndex = hrInterviewRecords.findIndex(
                record => record.question === question
            );

            const record = {
                candidateName: hrInterviewDetails.candidateName,
                role: hrInterviewDetails.role,
                question: question,
                answer: answer,
                evaluation: evaluation
            };

            if (existingIndex !== -1) {
                hrInterviewRecords[existingIndex] = record;
            } else {
                hrInterviewRecords.push(record);
            }

            hrAnswerCount = hrInterviewRecords.length;
            updateInterviewProgress();
        }

    } catch (error) {

        resultElement.innerText = "Error: " + error.message;

    }
}


// ==========================================
// INTERVIEW PROGRESS DASHBOARD
// ==========================================

function updateInterviewProgress() {

    const totalQuestions = hrQuestionCount;
    const totalAnswers = hrAnswerCount;

    const progress = totalQuestions > 0
        ? Math.min((totalAnswers / totalQuestions) * 100, 100)
        : 0;

    const questionCounter =
        document.getElementById("questionCounter");

    const answerCounter =
        document.getElementById("answerCounter");

    const progressBar =
        document.getElementById("interviewProgress");

    const progressText =
        document.getElementById("progressText");

    if (questionCounter) {
        questionCounter.innerText =
            "Questions Asked: " + totalQuestions;
    }

    if (answerCounter) {
        answerCounter.innerText =
            "Answers Submitted: " + totalAnswers;
    }

    if (progressBar) {
        progressBar.value = progress;
    }

    if (progressText) {
        progressText.innerText =
            Math.round(progress) + "% Completed";
    }
}
document.addEventListener("DOMContentLoaded", loadProfessionalDashboard);

// ==========================================
// NORMAL INTERVIEW RESULT DASHBOARD
// ==========================================

function showInterviewResult() {

    const totalQuestions = interviewQuestions.length;
    const attempted = candidateAnswers.length;

    document.getElementById("totalQuestions").innerText =
        totalQuestions;

    document.getElementById("attemptedQuestions").innerText =
        attempted;

    const status =
        document.getElementById("interviewResultStatus");

    if (attempted === totalQuestions) {
        status.innerText = "Completed";
    } else if (attempted > 0) {
        status.innerText = "In Progress";
    } else {
        status.innerText = "Not Started";
    }
}


// ==========================================
// DOWNLOAD INTERVIEW REPORT
// ==========================================

function downloadInterviewReport() {

    const isHRInterview =
        Boolean(hrInterviewDetails.candidateName);

    if (isHRInterview && hrQuestionHistory.length === 0) {
        alert("No HR interview questions available yet!");
        return;
    }

    if (!isHRInterview && candidateAnswers.length === 0) {
        alert("No interview answers available yet!");
        return;
    }

    const role = isHRInterview
        ? hrInterviewDetails.role
        : document.getElementById("role").value.trim();

    let report = "AI VIDEO INTERVIEWER REPORT\n";
    report += "================================\n\n";

    report += "Job Role: " + role + "\n";

    if (isHRInterview) {
        report += "Candidate Name: " +
            hrInterviewDetails.candidateName + "\n";

        report += "Experience: " +
            hrInterviewDetails.experience + "\n";

        report += "Total Questions: " +
            hrQuestionCount + "\n";

        report += "Answers Evaluated: " +
            hrAnswerCount + "\n\n";

        report += "JOB DESCRIPTION:\n";
        report += hrInterviewDetails.description + "\n\n";

        report += "HR INTERVIEW QUESTIONS:\n";
        report += "--------------------------------\n\n";

        hrQuestionHistory.forEach((question, index) => {
            report += "Question " + (index + 1) + ":\n";
            report += question + "\n\n";
        });

    } else {

        report += "Total Questions: " +
            interviewQuestions.length + "\n";

        report += "Attempted Questions: " +
            candidateAnswers.length + "\n\n";

        report += "INTERVIEW QUESTIONS AND ANSWERS\n";
        report += "--------------------------------\n\n";

        candidateAnswers.forEach((item, index) => {
            report += "Question " + (index + 1) + ":\n";
            report += item.question + "\n\n";

            report += "Candidate Answer:\n";
            report += item.answer + "\n\n";

            report += "--------------------------------\n\n";
        });
    }

    report += "AI EVALUATION FEEDBACK\n";
    report += "--------------------------------\n\n";

    report += latestEvaluation ||
        "No AI evaluation available yet.";

    const blob = new Blob([report], {
        type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "AI_Interview_Report.txt";

    link.click();

    URL.revokeObjectURL(url);
}

// ==========================================
// SAVE COMPLETE HR INTERVIEW
// ==========================================

async function saveHRInterview() {

    if (!hrInterviewDetails.candidateName) {
        alert("Please start an HR interview first!");
        return;
    }

    if (!hrInterviewRecords || hrInterviewRecords.length === 0) {
        alert("Please evaluate at least one answer first!");
        return;
    }

    try {

        const response = await fetch("/save_hr_interview", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                candidateName: hrInterviewDetails.candidateName,
                role: hrInterviewDetails.role,
                records: hrInterviewRecords
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not save interview");
        }

        alert("Interview records saved successfully!");

    } catch (error) {

        alert("Error saving interview: " + error.message);

    }
}

async function downloadHRPDF() {
    if (!hrInterviewDetails.candidateName) {
        alert("Please start an HR interview first!");
        return;
    }

    if (!hrInterviewRecords || hrInterviewRecords.length === 0) {
        alert("Please evaluate at least one answer first!");
        return;
    }

    try {
        const response = await fetch("/download_hr_report", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                candidateName: hrInterviewDetails.candidateName,
                role: hrInterviewDetails.role,
                records: hrInterviewRecords
            })
        });

        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || "PDF generation failed");
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = "AI_Interview_Report.pdf";
        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);

    } catch (error) {
        alert("PDF Error: " + error.message);
    }
}

async function loadProfessionalDashboard() {
    try {
        const response = await fetch("/dashboard_data");

        if (!response.ok) {
            throw new Error("Dashboard data could not load");
        }

        const data = await response.json();

        const totalInterviews = document.getElementById("totalInterviews");
        const totalCandidates = document.getElementById("totalCandidates");
        const totalQuestions = document.getElementById("dashboardTotalQuestions");
        const averageScore = document.getElementById("averageScore");

        const selectedCount = document.getElementById("selectedCount");
        const rejectedCount = document.getElementById("rejectedCount");
        const pendingCount = document.getElementById("pendingCount");

        const history = document.getElementById("interviewHistory");

        if (totalInterviews) totalInterviews.textContent = data.totalInterviews || 0;
        if (totalCandidates) totalCandidates.textContent = data.totalCandidates || 0;
        if (totalQuestions) totalQuestions.textContent = data.totalQuestions || 0;
        if (averageScore) averageScore.textContent = (data.averageScore || 0) + "/10";

        const selected = Number(data.selectedCount) || 0;
        const rejected = Number(data.rejectedCount) || 0;
        const pending = Number(data.pendingCount) || 0;

        if (selectedCount) selectedCount.textContent = selected;
        if (rejectedCount) rejectedCount.textContent = rejected;
        if (pendingCount) pendingCount.textContent = pending;

        // PIE CHART
        const chartCanvas = document.getElementById("candidatePieChart");

        if (chartCanvas && typeof Chart !== "undefined") {

            if (candidatePieChart) {
                candidatePieChart.destroy();
            }

            candidatePieChart = new Chart(chartCanvas, {
                type: "pie",

                data: {
                    labels: ["Selected", "Rejected", "Pending"],

                    datasets: [{
                        data: [selected, rejected, pending],

                        backgroundColor: [
                            "#22c55e",
                            "#ef4444",
                            "#f59e0b"
                        ],

                        borderColor: "#172338",
                        borderWidth: 3
                    }]
                },

                options: {
                    responsive: true,

                    plugins: {
                        legend: {
                            position: "bottom",

                            labels: {
                                color: "#ffffff",
                                padding: 18
                            }
                        }
                    }
                }
            });

        } else if (chartCanvas) {
            console.error("Chart.js library is not loaded!");
        }

        // INTERVIEW HISTORY
        if (history) {

            history.innerHTML = "";

            const items = Array.isArray(data.history)
                ? data.history.slice().reverse()
                : [];

            if (items.length === 0) {

                history.textContent = "No interview history available.";

            } else {

                items.forEach(item => {

                    const div = document.createElement("div");
                    div.className = "history-item";

                    const details = document.createElement("p");

                    details.textContent =
                        (item.candidateName || "Unknown Candidate") +
                        " | " +
                        (item.role || "No role") +
                        " | " +
                        (item.questionCount || 0) +
                        " Questions";

                    const statusLabel = document.createElement("label");
                    statusLabel.textContent = "Candidate Status: ";

                    const statusSelect = document.createElement("select");

                    ["Pending", "Selected", "Rejected"].forEach(status => {

                        const option = document.createElement("option");

                        option.value = status;
                        option.textContent = status;

                        statusSelect.appendChild(option);
                    });

                    statusSelect.value = item.status || "Pending";

                    statusSelect.addEventListener("change", async function () {

                        const newStatus = statusSelect.value;

                        try {

                            const statusResponse = await fetch(
                                "/update_interview_status",
                                {
                                    method: "POST",

                                    headers: {
                                        "Content-Type": "application/json"
                                    },

                                    body: JSON.stringify({
                                        index: item.index,
                                        status: newStatus
                                    })
                                }
                            );

                            const result = await statusResponse.json();

                            if (!statusResponse.ok) {
                                throw new Error(
                                    result.error || "Status update failed"
                                );
                            }

                            alert("Candidate status updated successfully!");

                            await loadProfessionalDashboard();

                        } catch (error) {

                            alert("Error: " + error.message);

                            statusSelect.value = item.status || "Pending";
                        }
                    });

                    div.appendChild(details);
                    div.appendChild(statusLabel);
                    div.appendChild(statusSelect);

                    history.appendChild(div);

                });
            }
        }

    } catch (error) {

        console.error("Dashboard Error:", error);

        alert("Dashboard could not load: " + error.message);
    }
}


// CANDIDATE SEARCH
function searchCandidate() {

    const searchInput = document
        .getElementById("candidateSearch")
        .value.toLowerCase();

    const candidates = document.querySelectorAll(".history-item");

    candidates.forEach(candidate => {

        const candidateName = candidate.textContent.toLowerCase();

        candidate.style.display =
            candidateName.includes(searchInput) ? "block" : "none";

    });
}

async function downloadExcelReport() {
    try {
        const response = await fetch("/download_excel_report");

        if (!response.ok) {
            const result = await response.json();
            throw new Error(result.error || "Excel download failed");
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = "AI_Interview_Report.xlsx";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);

    } catch (error) {
        alert("Excel Error: " + error.message);
    }
}
