Page({
  data: {
    nums: [],
    expression: '',
    resultMsg: '', // 用于在页面显示验证结果
    resultStatus: '', // 'success' | 'error' | ''
    solutionMsg: '' // 用于显示参考答案
  },

  onLoad() {
    this.newGame()
  },

  // --- 游戏流程控制 ---

  newGame() {
    let nums;
    let attempts = 0;
    // 保证生成的题目一定有解
    do {
      nums = [];
      for (let i = 0; i < 4; i++) {
        nums.push(Math.floor(Math.random() * 10) + 1);
      }
      attempts++;
      if (attempts > 200) break; // 防死循环
    } while (!this.solve24(nums)); // 仅检查是否有解

    this.setData({
      nums,
      expression: '',
      resultMsg: '',
      resultStatus: '',
      solutionMsg: ''
    });
  },

  onInput(e) {
    // 输入变动时，清空之前的状态
    this.setData({
      expression: e.detail.value,
      resultMsg: '',
      resultStatus: ''
    });
  },

  // --- 核心功能：验证结果 ---

  checkResult() {
    let { expression, nums } = this.data;
    
    // 0. 输入标准化：兼容中文括号
    if (expression) {
      expression = expression.replace(/（/g, '(').replace(/）/g, ')');
    }

    // 1. 空校验
    if (!expression || !expression.trim()) {
      wx.showToast({ title: '请输入算式', icon: 'none' });
      return;
    }

    // 2. 核心规则：数字合法性校验
    // 必须严格使用给定的4个数字，且次数匹配
    const validation = this.validateNumbers(expression, nums);
    if (!validation.valid) {
      wx.showToast({ title: validation.msg, icon: 'none' });
      return;
    }

    // 3. 计算结果
    try {
      const result = this.calculate(expression);
      
      // 浮点数比较，允许极小误差
      if (Math.abs(result - 24) < 1e-6) {
        this.setData({
          resultMsg: '结果正确 ✅',
          resultStatus: 'success'
        });
      } else {
        // 保留至多2位小数展示
        const displayVal = parseFloat(result.toFixed(2));
        this.setData({
          resultMsg: `结果不对 ❌，计算结果为 ${displayVal}`,
          resultStatus: 'error'
        });
      }
    } catch (error) {
      // 捕获计算过程中的错误（如格式错误、除零等）
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  // --- 核心功能：查看答案 ---

  showAnswer() {
    // 为了不影响当前正在玩的状态，我们基于当前题目数字重新计算一个解
    const solution = this.getOneSolution(this.data.nums);
    if (solution) {
      this.setData({
        solutionMsg: `一种可行解：${solution} = 24`
      });
    } else {
      this.setData({
        solutionMsg: '本题似乎无解（理论上不应出现）'
      });
    }
  },

  // --- 辅助算法区域 ---

  /**
   * 校验算式中的数字是否与题目一致
   */
  validateNumbers(expr, targetNums) {
    // 1. 字符合法性校验：只允许 数字 . + - * / ( ) 空格
    if (/[^0-9\.\+\-\*\/\(\)\s]/.test(expr)) {
      const illegalChar = expr.match(/[^0-9\.\+\-\*\/\(\)\s]/)[0];
      return { valid: false, msg: '包含非法字符: ' + illegalChar };
    }

    // 2. 提取算式中的所有数字（支持整数和小数）
    const matches = expr.match(/\d+(\.\d+)?/g);
    
    if (!matches) {
      return { valid: false, msg: '算式中没有数字' };
    }

    const inputNums = matches.map(Number);

    if (inputNums.length !== targetNums.length) {
      return { valid: false, msg: '输入的数字数量不符合题目要求' };
    }

    // 排序后对比
    inputNums.sort((a, b) => a - b);
    const sortedTargets = [...targetNums].sort((a, b) => a - b);

    for (let i = 0; i < 4; i++) {
      if (Math.abs(inputNums[i] - sortedTargets[i]) > 1e-6) {
        return { valid: false, msg: '输入的数字不符合题目要求' };
      }
    }

    return { valid: true };
  },

  /**
   * 求解器：仅判断是否有解（用于出题）
   * @param {Array<number>} nums 
   */
  solve24(nums) {
    if (nums.length === 1) {
      return Math.abs(nums[0] - 24) < 1e-6;
    }
    for (let i = 0; i < nums.length; i++) {
      for (let j = 0; j < nums.length; j++) {
        if (i === j) continue;
        const rest = nums.filter((_, idx) => idx !== i && idx !== j);
        const a = nums[i], b = nums[j];
        
        if (this.solve24([...rest, a + b])) return true;
        if (this.solve24([...rest, a - b])) return true;
        if (this.solve24([...rest, b - a])) return true;
        if (this.solve24([...rest, a * b])) return true;
        if (b !== 0 && this.solve24([...rest, a / b])) return true;
        if (a !== 0 && this.solve24([...rest, b / a])) return true;
      }
    }
    return false;
  },

  /**
   * 求解器：返回一个具体的算式字符串（用于查看答案）
   * @param {Array<number>} nums 
   * @returns {string|null}
   */
  getOneSolution(nums) {
    // 将数字包装成对象：{ val: 数值, expr: "表达式字符串" }
    const items = nums.map(n => ({ val: n, expr: String(n) }));
    return this.solveRecursive(items);
  },

  solveRecursive(items) {
    if (items.length === 1) {
      if (Math.abs(items[0].val - 24) < 1e-6) {
        return items[0].expr;
      }
      return null;
    }

    for (let i = 0; i < items.length; i++) {
      for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        
        const rest = items.filter((_, idx) => idx !== i && idx !== j);
        const a = items[i];
        const b = items[j];

        // 尝试四则运算，构建新的表达式对象
        // 注意：生成的表达式都包上括号，确保优先级正确
        const nextSteps = [
          { val: a.val + b.val, expr: `(${a.expr}+${b.expr})` },
          { val: a.val - b.val, expr: `(${a.expr}-${b.expr})` },
          { val: b.val - a.val, expr: `(${b.expr}-${a.expr})` },
          { val: a.val * b.val, expr: `(${a.expr}*${b.expr})` }
        ];
        
        if (Math.abs(b.val) > 1e-6) {
          nextSteps.push({ val: a.val / b.val, expr: `(${a.expr}/${b.expr})` });
        }
        if (Math.abs(a.val) > 1e-6) {
          nextSteps.push({ val: b.val / a.val, expr: `(${b.expr}/${a.expr})` });
        }

        for (const step of nextSteps) {
          const res = this.solveRecursive([...rest, step]);
          if (res) return res;
        }
      }
    }
    return null;
  },

  /**
   * 计算算式结果 (Shunting-yard algorithm)
   * 支持 + - * / ( )
   */
  calculate(expression) {
    // 1. 词法分析 (Tokenize)
    const tokens = [];
    let numBuffer = '';
    // 移除空白
    const expr = expression.replace(/\s+/g, '');
    
    for (let i = 0; i < expr.length; i++) {
      const char = expr[i];
      if (/\d|\./.test(char)) {
        numBuffer += char;
      } else if (['+', '-', '*', '/', '(', ')'].includes(char)) {
        if (numBuffer) {
          tokens.push(parseFloat(numBuffer));
          numBuffer = '';
        }
        tokens.push(char);
      } else {
        throw new Error('包含非法字符: ' + char);
      }
    }
    if (numBuffer) tokens.push(parseFloat(numBuffer));

    if (tokens.length === 0) throw new Error('算式为空');

    // 2. 调度场算法：中缀转后缀 (RPN)
    const outputQueue = [];
    const operatorStack = [];
    const precedence = { '+': 1, '-': 1, '*': 2, '/': 2 };

    for (const token of tokens) {
      if (typeof token === 'number') {
        outputQueue.push(token);
      } else if ('+-*/'.includes(token)) {
        while (
          operatorStack.length > 0 &&
          operatorStack[operatorStack.length - 1] !== '(' &&
          precedence[operatorStack[operatorStack.length - 1]] >= precedence[token]
        ) {
          outputQueue.push(operatorStack.pop());
        }
        operatorStack.push(token);
      } else if (token === '(') {
        operatorStack.push(token);
      } else if (token === ')') {
        while (operatorStack.length > 0 && operatorStack[operatorStack.length - 1] !== '(') {
          outputQueue.push(operatorStack.pop());
        }
        if (operatorStack.length === 0) throw new Error('括号不匹配');
        operatorStack.pop(); // 弹出左括号
      }
    }
    
    while (operatorStack.length > 0) {
      const op = operatorStack.pop();
      if (op === '(') throw new Error('括号不匹配');
      outputQueue.push(op);
    }

    // 3. 计算后缀表达式
    const stack = [];
    for (const token of outputQueue) {
      if (typeof token === 'number') {
        stack.push(token);
      } else {
        if (stack.length < 2) throw new Error('算式格式错误');
        const b = stack.pop();
        const a = stack.pop();

        if (token === '/' && Math.abs(b) < 1e-9) throw new Error('除数不能为0');

        let res = 0;
        switch (token) {
          case '+': res = a + b; break;
          case '-': res = a - b; break;
          case '*': res = a * b; break;
          case '/': res = a / b; break;
        }
        stack.push(res);
      }
    }

    if (stack.length !== 1) throw new Error('算式无效');
    return stack[0];
  }
});