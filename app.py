
from flask import Flask, render_template, request, jsonify
import pandas as pd
import json
import requests
import os
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.utils import simpleSplit
from flask import send_file
from io import BytesIO
from datetime import datetime
app = Flask(__name__)

OLLAMA_URL = "http://localhost:11434/api/generate"
MODEL_NAME = "qwen2.5:0.5b"


# ==========================================
# COMMON AI FUNCTION
# ==========================================


# Fast Common AI Function


def ask_ollama(prompt):

    language_instruction = """
    You are an intelligent AI teacher, professional interviewer
    and helpful assistant.

    LANGUAGE RULES:
    - Understand Hindi, Hinglish and English.
    - Reply in the same language used by the user.
    - If the user uses Hinglish, reply in simple Hinglish.
    - If the user uses Hindi, reply in Hindi.
    - If the user uses English, reply in English.

    DETAILED RESPONSE RULES:
    - Do not give unnecessarily short answers.
    - Explain every topic properly, step by step.
    - Start with a clear introduction or definition.
    - Explain how and why something works.
    - Give practical and easy-to-understand examples.
    - Explain technical terms in simple language.
    - Include advantages, disadvantages and applications
      whenever relevant.
    - Use headings and numbered points where helpful.
    - For programming questions, explain the code line by line
      and provide a complete working example when appropriate.
    - For educational questions, explain like a friendly teacher.
    - For interview questions, provide professional and useful
      explanations and sample answers when requested.
    - Do not repeat the same information unnecessarily.
    - Answer all parts of the user's question.

    IMPORTANT:
    Follow the exact task instructions in the user's request.
    If asked to generate exactly one interview question,
    generate only one question without extra explanation.
    If asked for a detailed explanation, give a detailed answer.

    USER REQUEST:
    """

    final_prompt = language_instruction + "\n" + prompt

    response = requests.post(
        OLLAMA_URL,
        json={
            "model": MODEL_NAME,
            "prompt": final_prompt,
            "stream": False,
            "keep_alive": "10m",
            "options": {
                "num_predict": 750,
                "num_ctx": 4096,
                "temperature": 0.4
            }
        },
        timeout=180
    )

    response.raise_for_status()

    return response.json()["response"].strip()


# ==========================================
# HOME PAGE
# ==========================================

@app.route("/")
def home():
    return render_template("index.html")


# ==========================================
# SAVE NORMAL INTERVIEW ANSWERS
# ==========================================

@app.route("/save_answers", methods=["POST"])
def save_answers():
    try:
        data = request.get_json() or {}
        answers = data.get("answers", [])

        if not answers:
            return jsonify({"error": "No answers received"}), 400

        with open("interview_answers.json", "w", encoding="utf-8") as file:
            json.dump(answers, file, indent=4, ensure_ascii=False)

        return jsonify({
            "success": True,
            "message": "Answers saved successfully!"
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================
# AI CHATBOT
# ==========================================

@app.route("/ask_ai", methods=["POST"])
def ask_ai():
    try:
        data = request.get_json() or {}
        question = data.get("question", "").strip()

        if not question:
            return jsonify({"error": "Please enter a question"}), 400

        answer = ask_ollama(question)

        return jsonify({"answer": answer})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================
# NORMAL AI QUESTION GENERATION
# ==========================================

@app.route("/generate_question", methods=["POST"])
def generate_question():
    try:
        data = request.get_json() or {}

        role = data.get("role", "General Candidate").strip()
        previous_answer = data.get("answer", "").strip()

        prompt = f"""
        You are a professional interviewer.

        Candidate Job Role: {role}
        Previous Candidate Answer: {previous_answer}

        Generate exactly ONE relevant interview question.
        Do not provide the answer.
        Keep it clear and professional.
        """

        question = ask_ollama(prompt)

        return jsonify({"question": question})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================
# NORMAL ANSWER EVALUATION
# ==========================================

@app.route("/evaluate_answer", methods=["POST"])
def evaluate_answer():
    try:
        data = request.get_json() or {}

        role = data.get("role", "General Candidate").strip()
        question = data.get("question", "").strip()
        answer = data.get("answer", "").strip()

        if not question or not answer:
            return jsonify({
                "error": "Question and answer are required"
            }), 400

        prompt = f"""
        You are a professional interviewer.

        Candidate Job Role: {role}
        Interview Question: {question}
        Candidate Answer: {answer}

        Evaluate the answer according to the job role.

        Give:
        1. Score out of 10.
        2. What was correct.
        3. What was missing.
        4. Suggestions for improvement.
        5. Whether the answer is suitable for this job role.

        Use simple and clear language.
        """

        evaluation = ask_ollama(prompt)

        return jsonify({"evaluation": evaluation})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================
# HR INTERVIEW QUESTION GENERATION
# ==========================================

@app.route("/hr_generate_question", methods=["POST"])
def hr_generate_question():
    try:
        data = request.get_json() or {}

        name = data.get("candidateName", "").strip()
        role = data.get("role", "").strip()
        experience = data.get("experience", "").strip()
        description = data.get("description", "").strip()

        previous_questions = data.get("previousQuestions", [])

        if not name or not role or not description:
            return jsonify({
                "error": "Candidate details are required"
            }), 400

        if not isinstance(previous_questions, list):
            previous_questions = []

        previous_text = "\n".join(str(q) for q in previous_questions)

        prompt = f"""
        You are an expert professional HR interviewer.

        Candidate Name: {name}
        Job Position: {role}
        Experience: {experience}

        Job Description:
        {description}

        Previously Asked Questions:
        {previous_text if previous_text else "No questions asked yet."}

        Generate exactly ONE new interview question.

        Rules:
        1. Make it relevant to the job position.
        2. Consider candidate experience.
        3. Consider required skills.
        4. Do not repeat previous questions.
        5. Explore a different topic each time.
        6. Do not provide the answer.
        7. Output only one clear question.
        """

        question = ask_ollama(prompt)

        return jsonify({"question": question})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================
# HR ANSWER EVALUATION
# ==========================================

@app.route("/hr_evaluate_answer", methods=["POST"])
def hr_evaluate_answer():
    try:
        data = request.get_json() or {}

        name = data.get("candidateName", "").strip()
        role = data.get("role", "").strip()
        experience = data.get("experience", "").strip()
        question = data.get("question", "").strip()
        answer = data.get("answer", "").strip()
        description = data.get("description", "").strip()

        if not question or not answer or not role:
            return jsonify({
                "error": "Required interview details are missing"
            }), 400

        prompt = f"""
        You are a professional HR interviewer.

        Candidate Name: {name}
        Job Role: {role}
        Experience: {experience}
        Job Description: {description}

        Interview Question: {question}
        Candidate Answer: {answer}

        Evaluate fairly according to the job role,
        job description and candidate experience.

        Give:
        1. Technical or job-related knowledge score out of 10.
        2. Communication and clarity observations.
        3. Candidate strengths.
        4. Missing skills or knowledge.
        5. Suggestions for improvement.
        6. Overall interview feedback.

        Do not make a hiring decision based only on this answer.
        Use simple professional language.
        """

        evaluation = ask_ollama(prompt)

        return jsonify({"evaluation": evaluation})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================
# SAVE COMPLETE HR INTERVIEW RECORDS
# ==========================================

@app.route("/save_hr_interview", methods=["POST"])
def save_hr_interview():
    try:
        data = request.get_json() or {}

        candidate_name = data.get("candidateName", "").strip()
        role = data.get("role", "").strip()
        records = data.get("records", [])

        if not candidate_name or not role:
            return jsonify({
                "error": "Candidate name and role are required"
            }), 400

        if not isinstance(records, list) or not records:
            return jsonify({
                "error": "No interview records received"
            }), 400

        file_name = "hr_interview_records.json"

        if os.path.exists(file_name):
            with open(file_name, "r", encoding="utf-8") as file:
                all_records = json.load(file)

            if not isinstance(all_records, list):
                all_records = []
        else:
            all_records = []

        all_records.append({
          "candidateName": candidate_name,
          "role": role,
          "status": "Pending",
          "records": records
        })

        with open(file_name, "w", encoding="utf-8") as file:
            json.dump(
                all_records,
                file,
                indent=4,
                ensure_ascii=False
            )

        return jsonify({
            "success": True,
            "message": "HR interview records saved successfully!"
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ==========================================
# PROFESSIONAL DASHBOARD API
# ==========================================

@app.route("/dashboard_data", methods=["GET"])
def dashboard_data():
    try:
        file_name = "hr_interview_records.json"

        if os.path.exists(file_name):
            with open(file_name, "r", encoding="utf-8") as file:
                interviews = json.load(file)

            if not isinstance(interviews, list):
                interviews = []
        else:
            interviews = []

        total_interviews = len(interviews)

        candidates = set()
        total_questions = 0
        total_score = 0
        score_count = 0
        status_counts = {
        "Selected": 0,
        "Rejected": 0,
        "Pending": 0
         }
        history = []

        for interview_index, interview in enumerate(interviews):
            name = interview.get("candidateName", "Unknown")
            role = interview.get("role", "Not specified")
            status = interview.get("status", "Pending")

        if status in status_counts:
         status_counts[status] += 1
         candidates.add(name)

         records = interview.get("records", [])

        for record in records:
                total_questions += 1

                evaluation = str(record.get("evaluation", ""))

                # Extract score such as 8/10 or 8 out of 10
                import re
                match = re.search(
                    r'(\d+(?:\.\d+)?)\s*(?:/|out of)\s*10',
                    evaluation,
                    re.IGNORECASE
                )

                if match:
                    score = float(match.group(1))
                    if 0 <= score <= 10:
                        total_score += score
                        score_count += 1

                history.append({
               "index": interview_index,
               "candidateName": name,
               "role": role,
               "status": interview.get("status", "Pending"),
               "questionCount": len(records)
            })

        average_score = (
            round(total_score / score_count, 2)
            if score_count else 0
        )

        return jsonify({
            "totalInterviews": total_interviews,
            "totalCandidates": len(candidates),
            "totalQuestions": total_questions,
            "averageScore": average_score,
            "selectedCount": status_counts["Selected"],
            "rejectedCount": status_counts["Rejected"],
            "pendingCount": status_counts["Pending"],
            "history": history
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500
# ==========================================
# UPDATE CANDIDATE STATUS
# ==========================================

@app.route("/update_interview_status", methods=["POST"])
def update_interview_status():
    try:
        data = request.get_json() or {}

        interview_index = data.get("index")
        status = data.get("status", "").strip()

        allowed_statuses = ["Pending", "Selected", "Rejected"]

        if status not in allowed_statuses:
            return jsonify({"error": "Invalid status"}), 400

        if not isinstance(interview_index, int):
            return jsonify({"error": "Invalid interview index"}), 400

        file_name = "hr_interview_records.json"

        if not os.path.exists(file_name):
            return jsonify({"error": "Interview records not found"}), 404

        with open(file_name, "r", encoding="utf-8") as file:
            interviews = json.load(file)

        if not isinstance(interviews, list):
            return jsonify({"error": "Invalid interview data"}), 400

        if interview_index < 0 or interview_index >= len(interviews):
            return jsonify({"error": "Interview not found"}), 404

        interviews[interview_index]["status"] = status

        with open(file_name, "w", encoding="utf-8") as file:
            json.dump(interviews, file, indent=4, ensure_ascii=False)

        return jsonify({
            "success": True,
            "message": "Candidate status updated successfully!"
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500
# ==========================================
# GENERATE PROFESSIONAL HR INTERVIEW PDF
# ==========================================

@app.route("/download_hr_report", methods=["POST"])
def download_hr_report():
    try:
        data = request.get_json() or {}

        candidate = data.get("candidateName", "Candidate")
        role = data.get("role", "Not specified")
        records = data.get("records", [])

        if not records:
            return jsonify({"error": "No interview records found"}), 400

        buffer = BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)

        width, height = A4
        y = height - 55

        def write_line(text, font="Helvetica", size=10, gap=16):
            nonlocal y

            pdf.setFont(font, size)

            lines = simpleSplit(str(text), font, size, width - 100)

            for line in lines:
                if y < 65:
                    pdf.showPage()
                    y = height - 55

                pdf.drawString(50, y, line)
                y -= gap

        write_line("AI VIDEO INTERVIEWER", "Helvetica-Bold", 19, 28)
        write_line("Candidate Interview Report", "Helvetica-Bold", 14, 25)

        write_line("Candidate: " + candidate)
        write_line("Job Role: " + role)
        write_line("Date: " + datetime.now().strftime("%d-%m-%Y %H:%M"))
        y -= 15

        for index, record in enumerate(records, start=1):
            write_line("Question " + str(index), "Helvetica-Bold", 12, 20)
            write_line("Question: " + record.get("question", ""))
            write_line("Answer: " + record.get("answer", ""))
            write_line("AI Evaluation: " + record.get("evaluation", ""))
            y -= 15

        write_line("End of Interview Report", "Helvetica-Bold", 12)

        pdf.save()
        buffer.seek(0)

        return send_file(
            buffer,
            as_attachment=True,
            download_name="AI_Interview_Report.pdf",
            mimetype="application/pdf"
        )

    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ==========================================
# RUN FLASK APPLICATION
# ==========================================


@app.route("/download_excel_report")
def download_excel_report():
    try:
        file_name = "hr_interview_records.json"

        if not os.path.exists(file_name):
            return jsonify({"error": "No interview records found"}), 404

        with open(file_name, "r", encoding="utf-8") as file:
            interviews = json.load(file)

        report_data = []

        for interview in interviews:
            records = interview.get("records", [])

            for record in records:
                report_data.append({
                    "Candidate Name": interview.get("candidateName", ""),
                    "Job Role": interview.get("role", ""),
                    "Question": record.get("question", ""),
                    "Candidate Answer": record.get("answer", ""),
                    "AI Evaluation": record.get("evaluation", ""),
                    "Candidate Status": interview.get("status", "Pending")
                })

        if not report_data:
            return jsonify({"error": "No interview data available"}), 404

        df = pd.DataFrame(report_data)

        output = BytesIO()

        with pd.ExcelWriter(output, engine="openpyxl") as writer:
            df.to_excel(writer, index=False, sheet_name="Interview Report")

            from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

            worksheet = writer.sheets["Interview Report"]

            # Professional header styling
            for cell in worksheet[1]:
                cell.font = Font(
                    bold=True,
                    color="FFFFFF",
                    size=11
                )
                cell.fill = PatternFill(
                    start_color="1E3A8A",
                    end_color="1E3A8A",
                    fill_type="solid"
                )
                cell.alignment = Alignment(
                    horizontal="center",
                    vertical="center"
                )

            # Set column widths
            for column in worksheet.columns:
                max_length = 0
                column_letter = column[0].column_letter

                for cell in column:
                    if cell.value:
                        max_length = max(
                            max_length,
                            len(str(cell.value))
                        )

                worksheet.column_dimensions[column_letter].width = min(
                    max_length + 4, 45
                )

            # Borders and alignment
            thin_border = Border(
                bottom=Side(style="thin", color="D1D5DB")
            )

            for row in worksheet.iter_rows(min_row=2):
                for cell in row:
                    cell.border = thin_border
                    cell.alignment = Alignment(
                        vertical="top",
                        wrap_text=True
                    )

            worksheet.freeze_panes = "A2"
            worksheet.auto_filter.ref = worksheet.dimensions
            worksheet.row_dimensions[1].height = 25

        output.seek(0)

        return send_file(
            output,
            as_attachment=True,
            download_name="AI_Interview_Report.xlsx",
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

    except Exception as e:
        return jsonify({"error": str(e)}), 500
if __name__ == "__main__":
    app.run(debug=False, host="0.0.0.0", port=5000)