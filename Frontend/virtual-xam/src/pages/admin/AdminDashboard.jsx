import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import adminAPI from '../../api/admin.api';
import { clearAuth } from '../../utils/auth';
import { toast } from '../../components/Toast';
import './AdminDashboard.css';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('students');
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showTestCreator, setShowTestCreator] = useState(false);
  const [lastSync, setLastSync] = useState(new Date());
  const [errorCount, setErrorCount] = useState(0);
  const [isErrorState, setIsErrorState] = useState(false);

  // Real-time sync every 1 minute (60000ms) - stop on repeated errors
  useEffect(() => {
    fetchData();
    
    // Only set interval if not in error state
    if (!isErrorState) {
      const interval = setInterval(() => {
        fetchData();
        setLastSync(new Date());
      }, 60000); // 1 minute
      return () => clearInterval(interval);
    }
  }, [activeTab, isErrorState]);

  const fetchData = async () => {
    try {
      if (activeTab === 'students') {
        const response = await adminAPI.getAllStudents();
        if (response && response.success) {
          setStudents(response.students || []);
          setErrorCount(0);
          setIsErrorState(false);
        } else {
          throw new Error(response?.message || 'Failed to fetch students');
        }
      } else if (activeTab === 'teachers') {
        const response = await adminAPI.getAllTeachers();
        if (response && response.success) {
          setTeachers(response.teachers || []);
          setErrorCount(0);
          setIsErrorState(false);
        } else {
          throw new Error(response?.message || 'Failed to fetch teachers');
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      const newErrorCount = errorCount + 1;
      setErrorCount(newErrorCount);
      
      // Stop polling after 3 consecutive errors
      if (newErrorCount >= 3) {
        setIsErrorState(true);
        toast.error(`Failed to fetch ${activeTab}. Auto-refresh stopped. Please refresh manually.`);
      } else if (newErrorCount === 1) {
        toast.error(`Error fetching ${activeTab}: ${error.message || 'Unknown error'}`);
      }
      
      // Set empty arrays on error to prevent UI issues
      if (activeTab === 'students') {
        setStudents([]);
      } else {
        setTeachers([]);
      }
    }
  };

  const handleLogout = () => {
    clearAuth();
    window.location.href = '/signin';
  };

  return (
    <div className="admin-dashboard">
      <header className="admin-header">
        <div className="header-content">
          <h1>Admin Dashboard</h1>
          <div className="header-actions">
            <button className="btn-primary" onClick={() => setShowTestCreator(true)}>
              + Create Test
            </button>
            <button className="btn-secondary" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="dashboard-content">
        <div className="tabs">
          <button
            className={`tab ${activeTab === 'students' ? 'active' : ''}`}
            onClick={() => setActiveTab('students')}
          >
            Students ({students.length})
          </button>
          <button
            className={`tab ${activeTab === 'teachers' ? 'active' : ''}`}
            onClick={() => setActiveTab('teachers')}
          >
            Teachers ({teachers.length})
          </button>
        </div>

        <div className="tab-content">
          {activeTab === 'students' && (
            <div className="users-list">
              <div className="list-header">
                <h2>Enrolled Students</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span className="sync-indicator">
                    🔄 {isErrorState ? 'Sync paused due to errors' : 'Syncing...'} Last updated: {lastSync.toLocaleTimeString()}
                  </span>
                  {isErrorState && (
                    <button 
                      className="btn-primary" 
                      onClick={() => {
                        setIsErrorState(false);
                        setErrorCount(0);
                        fetchData();
                      }}
                      style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                    >
                      Retry Sync
                    </button>
                  )}
                </div>
              </div>
              <div className="users-grid">
                {students.map((student) => (
                  <div key={student._id || student.id} className="user-card">
                    <div className="user-avatar">
                      {student.name?.charAt(0).toUpperCase() || 'S'}
                    </div>
                    <div className="user-info">
                      <h3>{student.name || 'Unknown'}</h3>
                      <p>{student.email || 'No email'}</p>
                      {student.phone && <p className="phone">{student.phone}</p>}
                      <span className="user-badge student">Student</span>
                    </div>
                  </div>
                ))}
                {students.length === 0 && (
                  <div className="empty-state">
                    <p>No students enrolled yet.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'teachers' && (
            <div className="users-list">
              <div className="list-header">
                <h2>Teachers</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span className="sync-indicator">
                    🔄 {isErrorState ? 'Sync paused due to errors' : 'Syncing...'} Last updated: {lastSync.toLocaleTimeString()}
                  </span>
                  {isErrorState && (
                    <button 
                      className="btn-primary" 
                      onClick={() => {
                        setIsErrorState(false);
                        setErrorCount(0);
                        fetchData();
                      }}
                      style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                    >
                      Retry Sync
                    </button>
                  )}
                </div>
              </div>
              <div className="users-grid">
                {teachers.map((teacher) => (
                  <div key={teacher._id || teacher.id} className="user-card">
                    <div className="user-avatar teacher">
                      {teacher.name?.charAt(0).toUpperCase() || 'T'}
                    </div>
                    <div className="user-info">
                      <h3>{teacher.name || 'Unknown'}</h3>
                      <p>{teacher.email || 'No email'}</p>
                      {teacher.phone && <p className="phone">{teacher.phone}</p>}
                      <span className="user-badge teacher">Teacher</span>
                    </div>
                  </div>
                ))}
                {teachers.length === 0 && (
                  <div className="empty-state">
                    <p>No teachers joined yet.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {showTestCreator && (
        <TestCreator
          students={students}
          teachers={teachers}
          onClose={() => setShowTestCreator(false)}
          onRefresh={fetchData}
          fetchStudents={async () => {
            const response = await adminAPI.getAllStudents();
            if (response.success) {
              setStudents(response.students || []);
              return response.students || [];
            }
            return students;
          }}
          fetchTeachers={async () => {
            const response = await adminAPI.getAllTeachers();
            if (response.success) {
              setTeachers(response.teachers || []);
              return response.teachers || [];
            }
            return teachers;
          }}
        />
      )}
    </div>
  );
};

// Test Creator Component
const TestCreator = ({ students, teachers, onClose, onRefresh, fetchStudents, fetchTeachers }) => {
  const [localStudents, setLocalStudents] = useState(students);
  const [localTeachers, setLocalTeachers] = useState(teachers);
  const [step, setStep] = useState(1); // 1: Test Details, 2: Questions, 3: Assign Users

  // Real-time sync when on step 3 (assign users) - every 1 minute
  useEffect(() => {
    if (step === 3 && fetchStudents && fetchTeachers) {
      const syncUsers = async () => {
        const updatedStudents = await fetchStudents();
        const updatedTeachers = await fetchTeachers();
        setLocalStudents(updatedStudents);
        setLocalTeachers(updatedTeachers);
      };
      syncUsers();
      const interval = setInterval(syncUsers, 60000); // 1 minute
      return () => clearInterval(interval);
    }
  }, [step, fetchStudents, fetchTeachers]);
  const [testData, setTestData] = useState({
    title: '',
    description: '',
    startAt: '',
    endAt: '',
    durationMinutes: 60,
    questions: [],
    assignedStudents: [],
    assignedTeachers: [],
    published: false
  });
  const [currentQuestion, setCurrentQuestion] = useState({
    questionText: '',
    options: ['', '', '', ''],
    correctOption: 1,
    marks: 1
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleTestDataChange = (e) => {
    const { name, value, type, checked } = e.target;
    setTestData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const addOption = () => {
    setCurrentQuestion(prev => ({
      ...prev,
      options: [...prev.options, '']
    }));
  };

  const removeOption = (index) => {
    if (currentQuestion.options.length > 2) {
      setCurrentQuestion(prev => ({
        ...prev,
        options: prev.options.filter((_, i) => i !== index)
      }));
      if (currentQuestion.correctOption > currentQuestion.options.length - 1) {
        setCurrentQuestion(prev => ({ ...prev, correctOption: 1 }));
      }
    }
  };

  const handleOptionChange = (index, value) => {
    setCurrentQuestion(prev => ({
      ...prev,
      options: prev.options.map((opt, i) => i === index ? value : opt)
    }));
  };

  const addQuestion = () => {
    if (!currentQuestion.questionText || currentQuestion.options.filter(o => o.trim()).length < 2) {
      toast.error('Please fill question text and at least 2 options');
      setMessage('Please fill question text and at least 2 options');
      return;
    }

    const question = {
      questionText: currentQuestion.questionText,
      options: currentQuestion.options
        .filter(opt => opt.trim())
        .map((opt, idx) => ({ optionId: idx + 1, text: opt })),
      correctOption: currentQuestion.correctOption,
      marks: currentQuestion.marks || 1
    };

    setTestData(prev => ({
      ...prev,
      questions: [...prev.questions, question]
    }));

    setCurrentQuestion({
      questionText: '',
      options: ['', '', '', ''],
      correctOption: 1,
      marks: 1
    });
    toast.success('Question added successfully!');
    setMessage('Question added!');
    setTimeout(() => setMessage(''), 2000);
  };

  const removeQuestion = (index) => {
    setTestData(prev => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== index)
    }));
  };

  // Helper function to extract question text from various formats
  const extractQuestionText = (item) => {
    if (typeof item === 'string') return item;
    if (typeof item === 'object' && item !== null) {
      return item.questionText || item.question || item.text || item.q || item.title || item.statement || null;
    }
    return null;
  };

  // Helper function to extract options from various formats
  const extractOptions = (item) => {
    if (!item || typeof item !== 'object') return null;
    
    // Direct options array
    if (Array.isArray(item.options)) return item.options;
    if (Array.isArray(item.option)) return item.option;
    if (Array.isArray(item.choices)) return item.choices;
    if (Array.isArray(item.alternatives)) return item.alternatives;
    
    // Options as object with keys like option1, option2, etc.
    const optionKeys = Object.keys(item).filter(key => 
      /^option[0-9]+$/i.test(key) || 
      /^choice[0-9]+$/i.test(key) || 
      /^alt[0-9]+$/i.test(key)
    );
    if (optionKeys.length > 0) {
      return optionKeys
        .sort((a, b) => {
          const numA = parseInt(a.match(/\d+/)?.[0] || '0');
          const numB = parseInt(b.match(/\d+/)?.[0] || '0');
          return numA - numB;
        })
        .map(key => item[key])
        .filter(opt => opt !== null && opt !== undefined && opt !== '');
    }
    
    return null;
  };

  // Helper function to extract correct answer from various formats
  const extractCorrectAnswer = (item, optionsLength) => {
    if (!item || typeof item !== 'object') return null;
    
    // Try various field names
    let answer = item.correctOption || item.correct || item.answer || item.answerKey || 
                 item.rightAnswer || item.solution || item.key || item.correctAnswer;
    
    if (answer === null || answer === undefined) return null;
    
    // Handle string answers (e.g., "A", "1", "option1")
    if (typeof answer === 'string') {
      answer = answer.trim();
      
      // Letter-based answers (A, B, C, D)
      if (/^[A-Z]$/i.test(answer)) {
        const letterIndex = answer.toUpperCase().charCodeAt(0) - 65; // A=0, B=1, etc.
        if (letterIndex >= 0 && letterIndex < optionsLength) {
          return letterIndex + 1; // Convert to 1-based index
        }
      }
      
      // Number strings ("1", "2", etc.)
      const numAnswer = parseInt(answer);
      if (!isNaN(numAnswer) && numAnswer >= 1 && numAnswer <= optionsLength) {
        return numAnswer;
      }
      
      // Option name matching (e.g., "option1", "choice2")
      const optionMatch = answer.match(/(\d+)/);
      if (optionMatch) {
        const optionNum = parseInt(optionMatch[1]);
        if (optionNum >= 1 && optionNum <= optionsLength) {
          return optionNum;
        }
      }
      
      // Try to find matching option text
      const matchingIndex = item.options?.findIndex(opt => {
        const optText = typeof opt === 'string' ? opt : (opt.text || opt.label || String(opt));
        return optText.toLowerCase().includes(answer.toLowerCase()) || 
               answer.toLowerCase().includes(optText.toLowerCase());
      });
      if (matchingIndex !== undefined && matchingIndex >= 0) {
        return matchingIndex + 1;
      }
    }
    
    // Handle number answers
    if (typeof answer === 'number') {
      if (answer >= 1 && answer <= optionsLength) {
        return answer;
      }
      // 0-based index conversion
      if (answer >= 0 && answer < optionsLength) {
        return answer + 1;
      }
    }
    
    return null;
  };

  // Helper function to normalize a single question
  const normalizeQuestion = (item, index) => {
    const questionNum = index + 1;
    
    // Extract question text
    const questionText = extractQuestionText(item);
    if (!questionText || (typeof questionText === 'string' && questionText.trim() === '')) {
      throw new Error(`Question ${questionNum}: Missing or empty question text`);
    }
    
    // Extract options
    let options = extractOptions(item);
    if (!options || !Array.isArray(options) || options.length < 2) {
      throw new Error(`Question ${questionNum}: Must have at least 2 options`);
    }
    
    // Filter out empty/null options and normalize
    options = options
      .map(opt => {
        if (opt === null || opt === undefined) return null;
        if (typeof opt === 'string') return opt.trim();
        if (typeof opt === 'object') {
          return (opt.text || opt.label || opt.value || opt.option || String(opt)).trim();
        }
        return String(opt).trim();
      })
      .filter(opt => opt && opt !== '');
    
    if (options.length < 2) {
      throw new Error(`Question ${questionNum}: Must have at least 2 non-empty options`);
    }
    
    // Extract correct answer
    const correctAnswer = extractCorrectAnswer(item, options.length);
    if (correctAnswer === null || correctAnswer === undefined) {
      throw new Error(`Question ${questionNum}: Missing or invalid correct answer. Provide correctOption (1-${options.length}), correct (A-D), or answer (option text)`);
    }
    
    if (correctAnswer < 1 || correctAnswer > options.length) {
      throw new Error(`Question ${questionNum}: Correct answer (${correctAnswer}) is out of range. Must be between 1 and ${options.length}`);
    }
    
    // Format options with optionId
    const formattedOptions = options.map((opt, optIdx) => ({
      optionId: optIdx + 1,
      text: typeof opt === 'string' ? opt : String(opt)
    }));
    
    return {
      questionText: typeof questionText === 'string' ? questionText.trim() : String(questionText).trim(),
      options: formattedOptions,
      correctOption: correctAnswer,
      marks: item.marks || item.points || item.score || 1,
      explanation: item.explanation || item.solution || item.answerExplanation || null
    };
  };

  // Helper function to extract questions array from various JSON structures
  const extractQuestionsArray = (jsonData) => {
    // If it's already an array, return it
    if (Array.isArray(jsonData)) {
      return jsonData;
    }
    
    // If it's an object, try to find questions array
    if (typeof jsonData === 'object' && jsonData !== null) {
      // Common property names
      const possibleKeys = [
        'questions', 'question', 'items', 'data', 'quiz', 
        'test', 'exam', 'qna', 'qa', 'problems', 'items'
      ];
      
      for (const key of possibleKeys) {
        if (Array.isArray(jsonData[key])) {
          return jsonData[key];
        }
      }
      
      // If object has numeric keys, treat as array-like object
      const numericKeys = Object.keys(jsonData)
        .filter(key => /^\d+$/.test(key))
        .map(key => parseInt(key))
        .sort((a, b) => a - b);
      
      if (numericKeys.length > 0) {
        return numericKeys.map(key => jsonData[key.toString()]);
      }
      
      // If object itself looks like a question, wrap it in array
      if (extractQuestionText(jsonData) || extractOptions(jsonData)) {
        return [jsonData];
      }
    }
    
    return null;
  };

  const handleJSONUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Reset file input
    e.target.value = '';

    try {
      // Check file type
      if (!file.name.toLowerCase().endsWith('.json')) {
        throw new Error('Please upload a .json file');
      }

      // Check file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('File size exceeds 5MB limit');
      }

      if (file.size === 0) {
        throw new Error('The file is empty');
      }

      // Read file content
      let text = await file.text();
      
      // Remove BOM (Byte Order Mark) if present
      if (text.length > 0 && text.charCodeAt(0) === 0xFEFF) {
        text = text.slice(1);
      }
      
      // Trim whitespace
      text = text.trim();
      
      // Check if file is empty after trimming
      if (!text) {
        throw new Error('The JSON file is empty');
      }

      // Parse JSON with comprehensive error handling
      let jsonData;
      try {
        jsonData = JSON.parse(text);
      } catch (parseError) {
        let errorMessage = 'Invalid JSON format. ';
        
        if (parseError.message.includes('Unexpected token')) {
          const match = parseError.message.match(/position (\d+)/);
          if (match) {
            const position = parseInt(match[1]);
            const lineNumber = text.substring(0, position).split('\n').length;
            const column = position - text.lastIndexOf('\n', position - 1);
            errorMessage += `Syntax error at line ${lineNumber}, column ${column}. `;
          }
          errorMessage += 'Check for missing commas, brackets, or quotes.';
        } else if (parseError.message.includes('Unexpected end')) {
          errorMessage += 'The JSON file appears to be incomplete or truncated.';
        } else if (parseError.message.includes('Unexpected number')) {
          errorMessage += 'Invalid number format. Check for trailing commas or invalid numeric values.';
        } else if (parseError.message.includes('Unexpected string')) {
          errorMessage += 'Invalid string format. Check for unclosed quotes or escape characters.';
        } else {
          errorMessage += parseError.message;
        }
        
        throw new Error(errorMessage);
      }
      
      // Validate JSON structure
      if (jsonData === null) {
        throw new Error('JSON file contains null. Please provide valid question data.');
      }
      
      if (typeof jsonData !== 'object') {
        throw new Error('JSON must be an object or array. Found: ' + typeof jsonData);
      }
      
      // Extract questions array from various formats
      let questions = extractQuestionsArray(jsonData);
      
      if (!questions || !Array.isArray(questions) || questions.length === 0) {
        throw new Error('No questions found in JSON. Supported formats:\n' +
          '1. Array: [{questionText, options, correctOption}]\n' +
          '2. Object: {questions: [...]}\n' +
          '3. Object with numeric keys: {"1": {...}, "2": {...}}\n' +
          '4. Single question object: {questionText, options, correctOption}');
      }

      // Normalize and validate each question
      const formattedQuestions = [];
      const validationErrors = [];
      const skippedQuestions = [];

      questions.forEach((q, idx) => {
        // Skip null/undefined items
        if (q === null || q === undefined) {
          skippedQuestions.push(idx + 1);
          return;
        }
        
        try {
          const normalized = normalizeQuestion(q, formattedQuestions.length + 1);
          formattedQuestions.push(normalized);
        } catch (error) {
          validationErrors.push(error.message);
        }
      });

      // Report skipped questions
      if (skippedQuestions.length > 0) {
        console.warn(`Skipped ${skippedQuestions.length} null/undefined question(s) at position(s): ${skippedQuestions.join(', ')}`);
      }

      // Check if we have any valid questions
      if (formattedQuestions.length === 0) {
        if (validationErrors.length > 0) {
          throw new Error(`No valid questions found. Errors:\n${validationErrors.slice(0, 10).join('\n')}${validationErrors.length > 10 ? `\n... and ${validationErrors.length - 10} more errors` : ''}`);
        } else {
          throw new Error('No valid questions found in the JSON file');
        }
      }

      // Report validation errors but continue if we have some valid questions
      if (validationErrors.length > 0) {
        const errorCount = validationErrors.length;
        const validCount = formattedQuestions.length;
        const totalCount = questions.length;
        
        console.warn(`Validation errors in ${errorCount} question(s):`, validationErrors);
        
        toast.warning(
          `Imported ${validCount} valid question(s). ${errorCount} question(s) had errors and were skipped.`
        );
      }

      // Sort questions by their original order (maintain order)
      // Questions are already in order from forEach, but we ensure proper numbering
      const finalQuestions = formattedQuestions.map((q, idx) => ({
        ...q,
        // Ensure question numbers are sequential
        questionNumber: idx + 1
      }));

      // Update test data with imported questions
      setTestData(prev => ({
        ...prev,
        questions: finalQuestions
      }));
      
      const successMsg = `Successfully imported ${finalQuestions.length} question${finalQuestions.length > 1 ? 's' : ''}!`;
      toast.success(successMsg);
      setMessage(successMsg);
      setTimeout(() => setMessage(''), 3000);
      
    } catch (error) {
      console.error('JSON upload error:', error);
      const errorMsg = error.message || 'Failed to parse JSON file. Please check the file format.';
      toast.error(errorMsg);
      setMessage(errorMsg);
      setTimeout(() => setMessage(''), 8000); // Show error longer for user to read
    }
  };

  const handleUserToggle = (userId, type) => {
    if (type === 'student') {
      setTestData(prev => ({
        ...prev,
        assignedStudents: prev.assignedStudents.includes(userId)
          ? prev.assignedStudents.filter(id => id !== userId)
          : [...prev.assignedStudents, userId]
      }));
    } else {
      setTestData(prev => ({
        ...prev,
        assignedTeachers: prev.assignedTeachers.includes(userId)
          ? prev.assignedTeachers.filter(id => id !== userId)
          : [...prev.assignedTeachers, userId]
      }));
    }
  };

  const handleSubmit = async () => {
    // Validate all fields
    const errors = [];
    
    if (!testData.title || testData.title.trim() === '') {
      errors.push('Test title is required');
    }
    
    if (!testData.startAt || testData.startAt.trim() === '') {
      errors.push('Start date and time is required');
    } else {
      const startDate = new Date(testData.startAt);
      if (isNaN(startDate.getTime())) {
        errors.push('Invalid start date format');
      }
    }
    
    if (testData.endAt && testData.endAt.trim() !== '') {
      const endDate = new Date(testData.endAt);
      if (isNaN(endDate.getTime())) {
        errors.push('Invalid end date format');
      } else if (testData.startAt) {
        const startDate = new Date(testData.startAt);
        if (endDate <= startDate) {
          errors.push('End date must be after start date');
        }
      }
    }
    
    if (!testData.durationMinutes || testData.durationMinutes < 1) {
      errors.push('Duration must be at least 1 minute');
    }
    
    if (!testData.questions || testData.questions.length === 0) {
      errors.push('At least one question is required');
    } else {
      // Validate each question
      testData.questions.forEach((q, idx) => {
        if (!q.questionText || q.questionText.trim() === '') {
          errors.push(`Question ${idx + 1}: Question text is required`);
        }
        if (!q.options || q.options.length < 2) {
          errors.push(`Question ${idx + 1}: At least 2 options are required`);
        }
        if (!q.correctOption || q.correctOption < 1 || q.correctOption > q.options.length) {
          errors.push(`Question ${idx + 1}: Invalid correct option selected`);
        }
      });
    }
    
    if (errors.length > 0) {
      errors.forEach(error => toast.error(error));
      setMessage(errors.join('. '));
      return;
    }

    setLoading(true);
    setMessage('');
    
    try {
      const response = await adminAPI.createTest(testData);
      if (response && response.success) {
        toast.success('Test created successfully!');
        setMessage('Test created successfully!');
        setTimeout(() => {
          onClose();
          onRefresh();
        }, 1500);
      } else {
        throw new Error(response?.message || 'Failed to create test');
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to create test';
      
      // Parse detailed error messages if available
      if (error.response?.data?.errors) {
        const validationErrors = error.response.data.errors;
        Object.keys(validationErrors).forEach(field => {
          toast.error(`${field}: ${validationErrors[field]}`);
        });
      } else {
        toast.error(errorMessage);
      }
      
      setMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="test-creator-overlay">
      <div className="test-creator-modal">
        <div className="modal-header">
          <h2>Create Test</h2>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        {message && (
          <div className={`message ${message.includes('Success') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}

        <div className="modal-steps">
          <div className={`step ${step >= 1 ? 'active' : ''}`}>1. Test Details</div>
          <div className={`step ${step >= 2 ? 'active' : ''}`}>2. Questions</div>
          <div className={`step ${step >= 3 ? 'active' : ''}`}>3. Assign Users</div>
        </div>

        <div className="modal-content">
          {step === 1 && (
            <div className="test-details-form">
              <div className="form-group">
                <label>Test Title *</label>
                <input
                  type="text"
                  name="title"
                  value={testData.title}
                  onChange={handleTestDataChange}
                  placeholder="Enter test title"
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  name="description"
                  value={testData.description}
                  onChange={handleTestDataChange}
                  placeholder="Enter test description"
                  rows="3"
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Start Date & Time *</label>
                  <input
                    type="datetime-local"
                    name="startAt"
                    value={testData.startAt}
                    onChange={handleTestDataChange}
                  />
                </div>
                <div className="form-group">
                  <label>End Date & Time</label>
                  <input
                    type="datetime-local"
                    name="endAt"
                    value={testData.endAt}
                    onChange={handleTestDataChange}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Duration (minutes) *</label>
                <input
                  type="number"
                  name="durationMinutes"
                  value={testData.durationMinutes}
                  onChange={handleTestDataChange}
                  min="1"
                />
              </div>
              <button className="btn-primary" onClick={() => setStep(2)}>
                Next: Add Questions
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="questions-form">
              <div className="upload-section">
                <label className="upload-label">
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleJSONUpload}
                    style={{ display: 'none' }}
                  />
                  📁 Upload Questions from JSON
                </label>
              </div>

              <div className="question-builder">
                <h3>Add Question</h3>
                <div className="form-group">
                  <label>Question Text *</label>
                  <textarea
                    value={currentQuestion.questionText}
                    onChange={(e) => setCurrentQuestion(prev => ({ ...prev, questionText: e.target.value }))}
                    placeholder="Enter your question here..."
                    rows="3"
                  />
                </div>
                <div className="options-section">
                  <label>Options *</label>
                  {currentQuestion.options.map((opt, idx) => (
                    <div key={idx} className="option-input">
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => handleOptionChange(idx, e.target.value)}
                        placeholder={`Option ${idx + 1}`}
                      />
                      {currentQuestion.options.length > 2 && (
                        <button className="remove-option" onClick={() => removeOption(idx)}>×</button>
                      )}
                    </div>
                  ))}
                  <button className="add-option-btn" onClick={addOption}>+ Add Option</button>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Correct Answer</label>
                    <select
                      value={currentQuestion.correctOption}
                      onChange={(e) => setCurrentQuestion(prev => ({ ...prev, correctOption: parseInt(e.target.value) }))}
                    >
                      {currentQuestion.options.map((_, idx) => (
                        <option key={idx + 1} value={idx + 1}>Option {idx + 1}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Marks</label>
                    <input
                      type="number"
                      value={currentQuestion.marks}
                      onChange={(e) => setCurrentQuestion(prev => ({ ...prev, marks: parseInt(e.target.value) || 1 }))}
                      min="1"
                    />
                  </div>
                </div>
                <button className="btn-primary" onClick={addQuestion}>
                  Add Question to Test
                </button>
              </div>

              <div className="questions-list">
                <h3>Questions Added ({testData.questions.length})</h3>
                {testData.questions.map((q, idx) => (
                  <div key={idx} className="question-item">
                    <div className="question-header">
                      <span>Q{idx + 1}: {q.questionText.substring(0, 50)}...</span>
                      <button className="remove-question" onClick={() => removeQuestion(idx)}>Remove</button>
                    </div>
                  </div>
                ))}
                {testData.questions.length > 0 && (
                  <button className="btn-primary" onClick={() => setStep(3)}>
                    Next: Assign Users
                  </button>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="assign-users-form">
              <div className="assign-section">
                <h3>Assign Teachers</h3>
                <p className="section-description">Select teachers who will proctor this test</p>
                <div className="users-checkbox-list">
                  {localTeachers.map((teacher) => (
                    <label key={teacher._id || teacher.id} className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={testData.assignedTeachers.includes(teacher._id || teacher.id)}
                        onChange={() => handleUserToggle(teacher._id || teacher.id, 'teacher')}
                      />
                      <span>{teacher.name} ({teacher.email})</span>
                    </label>
                  ))}
                  {localTeachers.length === 0 && <p className="no-users">No teachers available</p>}
                </div>
                {testData.assignedTeachers.length > 0 && (
                  <div className="selected-count">
                    {testData.assignedTeachers.length} teacher(s) selected
                  </div>
                )}
              </div>

              <div className="assign-section">
                <h3>Assign Students</h3>
                <p className="section-description">Select students who can attempt this test</p>
                <div className="users-checkbox-list">
                  {localStudents.map((student) => (
                    <label key={student._id || student.id} className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={testData.assignedStudents.includes(student._id || student.id)}
                        onChange={() => handleUserToggle(student._id || student.id, 'student')}
                      />
                      <span>{student.name} ({student.email})</span>
                    </label>
                  ))}
                  {localStudents.length === 0 && <p className="no-users">No students available</p>}
                </div>
                {testData.assignedStudents.length > 0 && (
                  <div className="selected-count">
                    {testData.assignedStudents.length} student(s) selected
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="published"
                    checked={testData.published}
                    onChange={handleTestDataChange}
                  />
                  Publish test immediately
                </label>
              </div>

              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => setStep(2)}>Back</button>
                <button className="btn-primary" onClick={handleSubmit} disabled={loading}>
                  {loading ? 'Creating...' : 'Create Test'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;

