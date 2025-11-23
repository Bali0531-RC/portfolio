// Mobile Navigation Toggle
document.addEventListener('DOMContentLoaded', function() {
    const hamburger = document.querySelector('.hamburger');
    const navMenu = document.querySelector('.nav-menu');
    const navLinks = document.querySelectorAll('.nav-link');

    // Toggle mobile menu
    if (hamburger) {
        hamburger.addEventListener('click', function() {
            hamburger.classList.toggle('active');
            navMenu.classList.toggle('active');
            const expanded = hamburger.getAttribute('aria-expanded') === 'true';
            hamburger.setAttribute('aria-expanded', String(!expanded));
        });
    }

    // Close mobile menu when clicking on a link
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            hamburger && hamburger.classList.remove('active');
            navMenu.classList.remove('active');
            hamburger && hamburger.setAttribute('aria-expanded', 'false');
        });
    });

    // Navbar scroll effect
    window.addEventListener('scroll', function() {
        const navbar = document.querySelector('.navbar');
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // Active nav link highlighting
    const sections = document.querySelectorAll('section');
    const navLinksArray = Array.from(navLinks);

    function setActiveNavLink() {
        let current = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            if (window.scrollY >= sectionTop - 200) {
                current = section.getAttribute('id');
            }
        });

        navLinksArray.forEach(link => {
            const wasActive = link.classList.contains('active');
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${current}`) {
                link.classList.add('active');
                if (!wasActive) {
                    const gradient = getComputedStyle(document.documentElement).getPropertyValue('--nav-gradient').trim();
                    if (gradient) {
                        link.style.background = gradient;
                        link.style.webkitBackgroundClip = 'text';
                        link.style.backgroundClip = 'text';
                        link.style.webkitTextFillColor = 'transparent';
                    }
                }
            } else if (wasActive) {
                link.style.background = '';
                link.style.webkitBackgroundClip = '';
                link.style.backgroundClip = '';
                link.style.webkitTextFillColor = '';
            }
        });
    }

    // Smooth scrolling for anchor links
    navLinksArray.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            const targetSection = document.querySelector(targetId);
            if (targetSection) {
                const offsetTop = targetSection.offsetTop - 80;
                window.scrollTo({ top: offsetTop, behavior: 'smooth' });
            }
        });
    });

    // Contact form handling with rate limiting and input sanitization
    const contactForm = document.getElementById('contactForm');
    let lastSubmitTime = 0;
    const SUBMIT_COOLDOWN = 30000; // 30 seconds between submissions

    contactForm.addEventListener('submit', function(e) {
        e.preventDefault();
        const now = Date.now();
        const timeSinceLastSubmit = now - lastSubmitTime;
        if (timeSinceLastSubmit < SUBMIT_COOLDOWN) {
            const waitTime = Math.ceil((SUBMIT_COOLDOWN - timeSinceLastSubmit) / 1000);
            showNotification(`Please wait ${waitTime} seconds between submissions`, 'error');
            return;
        }

        const formData = new FormData(contactForm);
        const rawName = formData.get('name') || '';
        const rawEmail = formData.get('email') || '';
        const rawSubject = formData.get('subject') || '';
        const rawMessage = formData.get('message') || '';
        const honeypot = formData.get('website') || '';

        const cleanData = {
            name: String(rawName).trim().slice(0, 100).replace(/[<>]/g, ''),
            email: String(rawEmail).trim().slice(0, 100).toLowerCase(),
            subject: String(rawSubject).trim().slice(0, 200).replace(/[<>]/g, ''),
            message: String(rawMessage).trim().slice(0, 1000).replace(/[<>]/g, ''),
            website: String(honeypot)
        };

        if (!cleanData.name || !cleanData.email || !cleanData.subject || !cleanData.message) {
            showNotification('Please fill in all fields', 'error');
            return;
        }
        if (cleanData.name.length < 2) {
            showNotification('Name must be at least 2 characters long', 'error');
            return;
        }
        if (cleanData.subject.length < 5) {
            showNotification('Subject must be at least 5 characters long', 'error');
            return;
        }
        if (cleanData.message.length < 10) {
            showNotification('Message must be at least 10 characters long', 'error');
            return;
        }
        if (!isValidEmail(cleanData.email)) {
            showNotification('Please enter a valid email address', 'error');
            return;
        }

        lastSubmitTime = now;

        const submitButton = contactForm.querySelector('button[type="submit"]');
        const originalText = submitButton.textContent;
        submitButton.textContent = 'Sending via Discord...';
        submitButton.disabled = true;
        submitButton.style.opacity = '0.7';

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000);

        fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cleanData),
            signal: controller.signal
        })
        .then(response => {
            clearTimeout(timeoutId);
            if (!response.ok) {
                if (response.status === 429) throw new Error('RATE_LIMITED');
                if (response.status >= 500) throw new Error('SERVER_ERROR');
                if (response.status === 400) throw new Error('BAD_REQUEST');
                throw new Error('NETWORK_ERROR');
            }
            return response.json();
        })
        .then(data => {
            submitButton.textContent = originalText;
            submitButton.disabled = false;
            submitButton.style.opacity = '1';
            if (data.success) {
                showNotification(data.message || 'Message sent successfully!', 'success');
                contactForm.reset();
            } else {
                showNotification(data.error || 'Failed to send message', 'error');
            }
        })
        .catch(error => {
            clearTimeout(timeoutId);
            submitButton.textContent = originalText;
            submitButton.disabled = false;
            submitButton.style.opacity = '1';
            if (error.name === 'AbortError') {
                showNotification('Request timed out. Please wait a moment and try again.', 'error');
            } else if (error.message === 'RATE_LIMITED') {
                showNotification('Too many requests. Please try again later.', 'error');
            } else if (error.message === 'SERVER_ERROR') {
                showNotification('Server error. Please try again later.', 'error');
                lastSubmitTime = 0;
            } else if (error.message === 'BAD_REQUEST') {
                showNotification('Invalid data. Please check your input.', 'error');
            } else {
                showNotification('Network error. Please check your connection and try again.', 'error');
                lastSubmitTime = 0;
            }
        });
    });

    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Enhanced notification system with safe textContent
    function showNotification(message, type) {
        const existingNotification = document.querySelector('.notification');
        if (existingNotification) existingNotification.remove();
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.style.cssText = `
            position: fixed; top: 20px; right: 20px; z-index: 10000;
            background: ${type === 'success' ? 'linear-gradient(135deg, #00ff88, #00ccaa)' : 'linear-gradient(135deg, #ff6b6b, #ff5252)'};
            color: ${type === 'success' ? '#000000' : '#ffffff'};
            border-radius: 12px; box-shadow: 0 8px 25px rgba(0,0,0,0.4);
            transform: translateX(400px); transition: transform 0.4s cubic-bezier(0.175,0.885,0.32,1.275);
            max-width: 380px; min-width: 300px;
        `;
        const content = document.createElement('div');
        content.className = 'notification-content';
        content.style.cssText = 'position: relative; padding: 1.2rem 1.5rem; display: flex; flex-direction: column; gap: 0.5rem;';
        const closeBtn = document.createElement('button');
        closeBtn.className = 'notification-close';
        closeBtn.type = 'button';
        closeBtn.setAttribute('aria-label', 'Close');
        closeBtn.textContent = '×';
        closeBtn.style.cssText = `position:absolute; top:8px; right:8px; background: rgba(0,0,0,0.2); border:none; width:24px; height:24px; border-radius:50%; cursor:pointer;`;
        const messageDiv = document.createElement('div');
        messageDiv.className = 'notification-message';
        messageDiv.textContent = String(message);
        messageDiv.style.cssText = 'font-size:14px; line-height:1.4; font-weight:500; margin-right:20px;';
        content.appendChild(closeBtn);
        content.appendChild(messageDiv);
        notification.appendChild(content);
        document.body.appendChild(notification);
        setTimeout(() => { notification.style.transform = 'translateX(0)'; }, 50);
        closeBtn.addEventListener('click', () => {
            notification.style.transform = 'translateX(400px)';
            setTimeout(() => notification.remove(), 350);
        });
        setTimeout(() => { if (notification.parentNode) { notification.style.transform = 'translateX(400px)'; setTimeout(() => notification.remove(), 350); } }, 6000);
    }

    // Intersection Observer for animations
    const observerOptions = { threshold: 0.1, rootMargin: '0px 0px -50px 0px' };
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    const animatedElements = document.querySelectorAll('.skill-category, .project-card, .about-stats .stat');
    animatedElements.forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
    });

    // Typing animation for code block - single source of truth
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const heroDescription = document.querySelector('.hero-description');
    const originalDescriptionText = heroDescription ? heroDescription.textContent : '';
    if (heroDescription) {
        heroDescription.textContent = '';
        heroDescription.style.opacity = '1';
    }

    const codeAnimation = document.querySelector('.code-animation');
    const codeLines = document.querySelectorAll('.code-line');
    const originalCodeTexts = [];
    codeLines.forEach((line, index) => {
        originalCodeTexts[index] = line.innerHTML;
        line.innerHTML = '';
        line.style.opacity = '0';
    });

    function typeHeroDescription() {
        if (!heroDescription) return;
        if (prefersReducedMotion) { heroDescription.textContent = originalDescriptionText; return; }
        let i = 0; (function typeChar(){ if (i < originalDescriptionText.length) { heroDescription.textContent += originalDescriptionText.charAt(i++); setTimeout(typeChar, 20); } })();
    }

    function typeCodeLine(lineIndex) {
        if (prefersReducedMotion) {
            codeLines.forEach((line, idx) => { line.innerHTML = originalCodeTexts[idx]; line.style.opacity = '1'; });
            return;
        }
        if (lineIndex >= codeLines.length) return;
        const line = codeLines[lineIndex];
        const htmlContent = originalCodeTexts[lineIndex];
        line.style.opacity = '1';
        const tempDiv = document.createElement('div'); tempDiv.innerHTML = htmlContent; const plainText = tempDiv.textContent || '';
        let charIndex = 0;
        (function typeChar(){
            if (charIndex < plainText.length) {
                let tempHtml = htmlContent; let plainIdx = 0; let resultHtml = ''; let i = 0;
                while (i < tempHtml.length && plainIdx <= charIndex) {
                    if (tempHtml.charAt(i) === '<') { const tagEnd = tempHtml.indexOf('>', i); if (tagEnd !== -1) { resultHtml += tempHtml.substring(i, tagEnd + 1); i = tagEnd + 1; } else { resultHtml += tempHtml.charAt(i++); } }
                    else { if (plainIdx < charIndex) { resultHtml += tempHtml.charAt(i); plainIdx++; } else if (plainIdx === charIndex) { resultHtml += tempHtml.charAt(i); plainIdx++; break; } i++; }
                }
                line.innerHTML = resultHtml; charIndex++;
                const currentChar = plainText.charAt(charIndex-1);
                let delay = 30; if (currentChar === ' ') delay = 10; if ('(){}'.includes(currentChar)) delay = 15;
                setTimeout(typeChar, delay);
            } else { line.innerHTML = htmlContent; setTimeout(() => typeCodeLine(lineIndex + 1), 150); }
        })();
    }

    setTimeout(() => { typeHeroDescription(); typeCodeLine(0); }, prefersReducedMotion ? 100 : 1000);

    // Project card 3D effect
    const projectCards = document.querySelectorAll('.project-card');
    projectCards.forEach(card => {
        card.addEventListener('mousemove', function(e) {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left; const y = e.clientY - rect.top;
            const centerX = rect.width / 2; const centerY = rect.height / 2;
            const rotateX = (y - centerY) / 10; const rotateY = (centerX - x) / 10;
            card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(10px)`;
        });
        card.addEventListener('mouseleave', function() { card.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) translateZ(0)'; });
    });

    // Parallax effect for hero section
    window.addEventListener('scroll', function() {
        const scrolled = window.pageYOffset;
        const heroContent = document.querySelector('.hero-content');
        const heroImage = document.querySelector('.hero-image');
        if (heroContent && heroImage) {
            heroContent.style.transform = `translateY(${scrolled * 0.1}px)`;
            heroImage.style.transform = `translateY(${scrolled * -0.1}px)`;
        }
    });

    // Scroll-to-top button
    let lastScrollPosition = 0;
    const scrollToTopBtn = document.createElement('button');
    scrollToTopBtn.innerHTML = '↑';
    scrollToTopBtn.style.cssText = `position: fixed; bottom: 30px; right: 30px; width: 50px; height: 50px; border-radius: 50%; background: linear-gradient(135deg, #00ff88, #00ccff); color:#000; border:none; font-size:20px; font-weight:bold; cursor:pointer; z-index:9998; transform: translateY(100px); transition: all .3s cubic-bezier(.4,0,.2,1); opacity:0; box-shadow:0 4px 15px rgba(0,255,136,.3);`;
    scrollToTopBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    document.body.appendChild(scrollToTopBtn);

    function handleScroll() {
        const currentScrollPosition = window.scrollY;
        if (currentScrollPosition > 300) { scrollToTopBtn.style.transform = 'translateY(0)'; scrollToTopBtn.style.opacity = '1'; }
        else { scrollToTopBtn.style.transform = 'translateY(100px)'; scrollToTopBtn.style.opacity = '0'; }
        if (Math.abs(currentScrollPosition - lastScrollPosition) < 5) return; lastScrollPosition = currentScrollPosition;
        const scrollPercent = (currentScrollPosition / (document.body.scrollHeight - window.innerHeight)) * 100;
        const baseHue = 160; const hue = (baseHue + scrollPercent * 2) % 360;
        const gradient = `linear-gradient(135deg, hsl(${hue}, 100%, 60%), hsl(${(hue + 60) % 360}, 100%, 60%))`;
        document.documentElement.style.setProperty('--nav-gradient', gradient);
        scrollToTopBtn.style.background = gradient;
        const gradientTexts = document.querySelectorAll('.section-title, .name, .nav-logo span, .contact-info h3');
        gradientTexts.forEach(text => { text.style.background = gradient; text.style.webkitBackgroundClip = 'text'; text.style.backgroundClip = 'text'; text.style.webkitTextFillColor = 'transparent'; });
        const primaryButtons = document.querySelectorAll('.btn-primary');
        primaryButtons.forEach(button => { button.style.background = gradient; button.style.color = '#000000'; });
        const activeNavLink = document.querySelector('.nav-link.active');
        if (activeNavLink) { activeNavLink.style.background = gradient; activeNavLink.style.webkitBackgroundClip = 'text'; activeNavLink.style.backgroundClip = 'text'; activeNavLink.style.webkitTextFillColor = 'transparent'; }
    }

    const throttledScroll = throttle(function() { handleScroll(); setActiveNavLink(); }, 150);
    window.addEventListener('scroll', throttledScroll);

    // Easter eggs and helpers as originally, using safe notification
    let konamiCode = [38, 38, 40, 40, 37, 39, 37, 39, 66, 65];
    let konamiIndex = 0;
    let secretCodes = { 'bali': [66,65,76,73], 'matrix': [77,65,84,82,73,88], 'dev': [68,69,86], 'snake': [83,78,65,75,69] };
    let currentSecretInputs = { bali: '', matrix: '', dev: '', snake: '' };

    function createConfetti() {
        const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#ffeaa7', '#fd79a8'];
        const confettiContainer = document.createElement('div');
        confettiContainer.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 9999;
        `;
        document.body.appendChild(confettiContainer);

        for (let i = 0; i < 50; i++) {
            const confetti = document.createElement('div');
            confetti.style.cssText = `
                position: absolute;
                width: 10px;
                height: 10px;
                background: ${colors[Math.floor(Math.random() * colors.length)]};
                left: ${Math.random() * 100}%;
                top: -10px;
                border-radius: 50%;
                animation: confetti-fall ${2 + Math.random() * 3}s linear forwards;
            `;
            confettiContainer.appendChild(confetti);
        }

        // Add confetti animation to CSS
        if (!document.querySelector('#confetti-style')) {
            const style = document.createElement('style');
            style.id = 'confetti-style';
            style.textContent = `
                @keyframes confetti-fall {
                    to {
                        transform: translateY(100vh) rotate(720deg);
                        opacity: 0;
                    }
                }
            `;
            document.head.appendChild(style);
        }

        setTimeout(() => {
            confettiContainer.remove();
        }, 5000);
    }

    // Screen shake effect
    function shakeScreen() {
        document.body.style.animation = 'shake 0.5s ease-in-out';
        setTimeout(() => {
            document.body.style.animation = 'none';
        }, 500);

        // Add shake animation to CSS if not exists
        if (!document.querySelector('#shake-style')) {
            const style = document.createElement('style');
            style.id = 'shake-style';
            style.textContent = `
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    25% { transform: translateX(-5px); }
                    75% { transform: translateX(5px); }
                }
            `;
            document.head.appendChild(style);
        }
    }

    document.addEventListener('keydown', function(e) {
        // Konami code check
        if (e.keyCode === konamiCode[konamiIndex]) {
            konamiIndex++;
            if (konamiIndex === konamiCode.length) {
                konamiIndex = 0;
                // Enhanced Matrix mode with confetti
                document.body.style.filter = 'hue-rotate(180deg) saturate(3) contrast(1.2)';
                document.body.style.animation = 'pulse 2s infinite';
                createConfetti();
                shakeScreen();
                showNotification('🎉 KONAMI CODE! Enhanced Matrix mode activated! 🚀', 'success');
                
                setTimeout(() => {
                    document.body.style.filter = 'none';
                    document.body.style.animation = 'none';
                    showNotification('✨ Matrix mode disabled. Reality restored!', 'success');
                }, 8000);
            }
        } else {
            konamiIndex = 0;
        }
        
        // Secret word checks
        const key = String.fromCharCode(e.keyCode).toLowerCase();
        
        // Check BALI
        if (key === 'b' || key === 'a' || key === 'l' || key === 'i') {
            currentSecretInputs.bali += key;
            if (currentSecretInputs.bali === 'bali') {
                currentSecretInputs.bali = '';
                document.body.style.background = 'linear-gradient(45deg, #ff6b6b, #4ecdc4, #45b7d1, #96ceb4)';
                document.body.style.backgroundSize = '400% 400%';
                document.body.style.animation = 'gradient 3s ease infinite';
                createConfetti();
                showNotification('🇭🇺 BALI SECRET UNLOCKED! Hungarian rainbow mode! 🌈', 'success');
                
                setTimeout(() => {
                    document.body.style.background = '#000000';
                    document.body.style.animation = 'none';
                }, 6000);
            }
            if (currentSecretInputs.bali.length > 4) currentSecretInputs.bali = '';
        } else {
            currentSecretInputs.bali = '';
        }
        
        // Check MATRIX
        if (key === 'm' || key === 'a' || key === 't' || key === 'r' || key === 'i' || key === 'x') {
            currentSecretInputs.matrix += key;
            if (currentSecretInputs.matrix === 'matrix') {
                currentSecretInputs.matrix = '';
                document.body.style.filter = 'invert(1) hue-rotate(90deg)';
                shakeScreen();
                showNotification('🕶️ MATRIX SECRET! You are in the Matrix now! 💊', 'success');
                
                setTimeout(() => {
                    document.body.style.filter = 'none';
                    showNotification('🔴 Red pill taken. Welcome back to reality!', 'error');
                }, 7000);
            }
            if (currentSecretInputs.matrix.length > 6) currentSecretInputs.matrix = '';
        } else {
            currentSecretInputs.matrix = '';
        }
        
        // Check DEV
        if (key === 'd' || key === 'e' || key === 'v') {
            currentSecretInputs.dev += key;
            if (currentSecretInputs.dev === 'dev') {
                currentSecretInputs.dev = '';
                // Dev mode - show secret info
                createConfetti();
                showNotification('💻 DEVELOPER MODE ACTIVATED! Check console for secrets... 🔍', 'success');
                console.log(`
    🚀 DEVELOPER SECRET UNLOCKED! 🚀
    
    Hey there, fellow developer! 👋
    
    You found the secret dev mode! Here are some goodies:
    
    🎯 Portfolio Stats:
    • Lines of code: ~1500+
    • Time spent: Many late nights 🌙
    • Coffee consumed: ERROR - Counter overflow ☕
    • Easter eggs: 5+ hidden features
    
    🔧 Tech Stack Deep Dive:
    • Frontend: Vanilla JS (because why not!)
    • Animations: CSS3 + Custom JS
    • Server: Node.js + Express
    • Discord Integration: Real-time notifications
    • Performance: Optimized with will-change
    • Security: Rate limiting + input sanitization
    
    🎮 Easter Eggs Found:
    • Konami Code: ↑↑↓↓←→←→BA (Matrix mode + confetti!)
    • Type "BALI" for Hungarian mode (rainbow + confetti!)
    • Type "MATRIX" for Matrix mode (screen shake!)
    • Type "DEV" for this message (confetti!)
    • Type "SNAKE" for a special game... 🐍
    
    🎨 Features Added:
    • Rate limiting (5s cooldown)
    • Input sanitization & validation
    • Enhanced error handling
    • Performance optimizations
    • Accessibility improvements
    • Visual Easter egg effects
    
    Want to connect? 
    GitHub: https://github.com/Bali0531-RC
    Discord: Available in notifications! 
                `);
            }
            if (currentSecretInputs.dev.length > 3) currentSecretInputs.dev = '';
        } else {
            currentSecretInputs.dev = '';
        }
        
        // Check SNAKE
        if (key === 's' || key === 'n' || key === 'a' || key === 'k' || key === 'e') {
            currentSecretInputs.snake += key;
            if (currentSecretInputs.snake === 'snake') {
                currentSecretInputs.snake = '';
                launchSnakeGame();
            }
            if (currentSecretInputs.snake.length > 5) currentSecretInputs.snake = '';
        } else {
            currentSecretInputs.snake = '';
        }
    });

    // Snake Game Easter Egg
    function launchSnakeGame() {
        showNotification('🐍 SNAKE GAME ACTIVATED! Use arrow keys to play!', 'success');
        
        // Create game container
        const gameContainer = document.createElement('div');
        gameContainer.id = 'snake-game-container';
        gameContainer.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            z-index: 10001;
            background: rgba(0, 0, 0, 0.95);
            border-radius: 20px;
            padding: 2rem;
            box-shadow: 0 20px 60px rgba(0, 255, 136, 0.3);
            border: 2px solid #00ff88;
        `;
        
        // Add title
        const title = document.createElement('h2');
        title.textContent = '🐍 ORBÁN SNAKE GAME 🦓';
        title.style.cssText = `
            text-align: center;
            margin-bottom: 1rem;
            background: linear-gradient(135deg, #00ff88, #00ccff);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            font-size: 1.5rem;
        `;
        
        // Add score
        const scoreDisplay = document.createElement('div');
        scoreDisplay.id = 'snake-score';
        scoreDisplay.textContent = 'Zebras collected: 0';
        scoreDisplay.style.cssText = `
            text-align: center;
            margin-bottom: 1rem;
            color: #00ff88;
            font-size: 1.2rem;
            font-weight: bold;
        `;
        
        // Create canvas
        const canvas = document.createElement('canvas');
        canvas.id = 'snake-canvas';
        canvas.width = 400;
        canvas.height = 400;
        canvas.style.cssText = `
            display: block;
            background: #111111;
            border: 2px solid #333333;
            border-radius: 10px;
        `;
        
        // Add close button
        const closeBtn = document.createElement('button');
        closeBtn.textContent = 'Close Game (ESC)';
        closeBtn.style.cssText = `
            margin-top: 1rem;
            width: 100%;
            padding: 0.8rem;
            background: linear-gradient(135deg, #ff6b6b, #ff5252);
            color: white;
            border: none;
            border-radius: 10px;
            font-weight: bold;
            cursor: pointer;
            transition: all 0.3s ease;
        `;
        closeBtn.onmouseover = () => closeBtn.style.transform = 'scale(1.05)';
        closeBtn.onmouseout = () => closeBtn.style.transform = 'scale(1)';
        closeBtn.onclick = () => {
            document.body.removeChild(gameContainer);
            document.removeEventListener('keydown', snakeGameKeyHandler);
        };
        
        gameContainer.appendChild(title);
        gameContainer.appendChild(scoreDisplay);
        gameContainer.appendChild(canvas);
        gameContainer.appendChild(closeBtn);
        document.body.appendChild(gameContainer);
        
        // Initialize game
        const ctx = canvas.getContext('2d');
        const gridSize = 20;
        const tileCount = canvas.width / gridSize;
        
        let snake = [{x: 10, y: 10}];
        let velocity = {x: 0, y: 0};
        let food = {x: 15, y: 15};
        let score = 0;
        let gameLoop;
        
        // Load Orbán image for snake head
        const orbanHead = new Image();
        orbanHead.src = 'orban.png';
        orbanHead.crossOrigin = 'anonymous';
        
        // Zebra emoji for food
        function drawZebra(x, y) {
            ctx.font = `${gridSize}px Arial`;
            ctx.fillText('🦓', x * gridSize, (y + 1) * gridSize);
        }
        
        function drawSnake() {
            snake.forEach((segment, index) => {
                if (index === 0) {
                    // Draw Orbán's head
                    if (orbanHead.complete) {
                        ctx.save();
                        ctx.beginPath();
                        ctx.arc(
                            segment.x * gridSize + gridSize / 2,
                            segment.y * gridSize + gridSize / 2,
                            gridSize / 2,
                            0,
                            Math.PI * 2
                        );
                        ctx.clip();
                        ctx.drawImage(
                            orbanHead,
                            segment.x * gridSize,
                            segment.y * gridSize,
                            gridSize,
                            gridSize
                        );
                        ctx.restore();
                    } else {
                        ctx.fillStyle = '#ff6b6b';
                        ctx.fillRect(segment.x * gridSize, segment.y * gridSize, gridSize - 2, gridSize - 2);
                    }
                } else {
                    // Draw black body
                    ctx.fillStyle = '#000000';
                    ctx.fillRect(segment.x * gridSize, segment.y * gridSize, gridSize - 2, gridSize - 2);
                    ctx.strokeStyle = '#333333';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(segment.x * gridSize, segment.y * gridSize, gridSize - 2, gridSize - 2);
                }
            });
        }
        
        function updateGame() {
            // Don't move if no velocity
            if (velocity.x === 0 && velocity.y === 0) {
                // Just draw the initial state
                ctx.fillStyle = '#111111';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                drawSnake();
                drawZebra(food.x, food.y);
                return;
            }
            
            // Move snake
            const head = {x: snake[0].x + velocity.x, y: snake[0].y + velocity.y};
            
            // Check wall collision
            if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount) {
                gameOver();
                return;
            }
            
            // Check self collision (skip the first segment which is the current head)
            for (let i = 1; i < snake.length; i++) {
                if (head.x === snake[i].x && head.y === snake[i].y) {
                    gameOver();
                    return;
                }
            }
            
            snake.unshift(head);
            
            // Check food collision
            if (head.x === food.x && head.y === food.y) {
                score++;
                scoreDisplay.textContent = `Zebras collected: ${score}`;
                // Generate new food
                food = {
                    x: Math.floor(Math.random() * tileCount),
                    y: Math.floor(Math.random() * tileCount)
                };
            } else {
                snake.pop();
            }
            
            // Draw
            ctx.fillStyle = '#111111';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            drawSnake();
            drawZebra(food.x, food.y);
        }
        
        function gameOver() {
            gameActive = false;
            clearInterval(gameLoop);
            gameLoop = null;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#ff6b6b';
            ctx.font = 'bold 30px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('GAME OVER!', canvas.width / 2, canvas.height / 2 - 20);
            ctx.fillStyle = '#00ff88';
            ctx.font = '20px Arial';
            ctx.fillText(`Zebras collected: ${score}`, canvas.width / 2, canvas.height / 2 + 20);
            ctx.fillStyle = '#ffffff';
            ctx.font = '16px Arial';
            ctx.fillText('Press SPACE to restart', canvas.width / 2, canvas.height / 2 + 50);
        }
        
        let gameActive = true;
        
        function snakeGameKeyHandler(e) {
            // Arrow keys for movement
            if (e.key === 'ArrowUp' && velocity.y === 0) {
                velocity = {x: 0, y: -1};
                e.preventDefault();
            } else if (e.key === 'ArrowDown' && velocity.y === 0) {
                velocity = {x: 0, y: 1};
                e.preventDefault();
            } else if (e.key === 'ArrowLeft' && velocity.x === 0) {
                velocity = {x: -1, y: 0};
                e.preventDefault();
            } else if (e.key === 'ArrowRight' && velocity.x === 0) {
                velocity = {x: 1, y: 0};
                e.preventDefault();
            }
            // ESC to close
            else if (e.key === 'Escape') {
                document.body.removeChild(gameContainer);
                document.removeEventListener('keydown', snakeGameKeyHandler);
                clearInterval(gameLoop);
            }
            // SPACE to restart
            else if (e.key === ' ' || e.keyCode === 32) {
                e.preventDefault();
                if (!gameActive) {
                    snake = [{x: 10, y: 10}];
                    velocity = {x: 0, y: 0};
                    food = {x: 15, y: 15};
                    score = 0;
                    scoreDisplay.textContent = 'Zebras collected: 0';
                    gameActive = true;
                    clearInterval(gameLoop);
                    gameLoop = setInterval(updateGame, 100);
                }
            }
        }
        
        document.addEventListener('keydown', snakeGameKeyHandler);
        
        // Start game loop
        gameLoop = setInterval(updateGame, 100);
    }

    // Performance optimization: Throttle scroll events
    function throttle(func, limit) {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        }
    }
});
