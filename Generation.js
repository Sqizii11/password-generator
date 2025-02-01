function generatePassword(length) {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+[]{}|;:,.<>?';
    let password = '';
    
    for (let i = 0; i < length; i++) {
        const randomIndex = Math.floor(Math.random() * characters.length);
        password += characters[randomIndex];
    }
    
    return password;
}

function getPasswordLength() {
    let length;
    do {
        length = parseInt(prompt("Введите длину пароля (от 6 до 11 символов):"), 10);
    } while (isNaN(length) || length < 6 || length > 11);
    
    return length;
}

const passwordLength = getPasswordLength();
const password = generatePassword(passwordLength);
console.log("Сгенерированный пароль:", password);