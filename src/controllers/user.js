import { dbConection } from "../config/db.js";
import { generateJWTT } from "../utils/jwt.js";
import fs from 'fs'
import path from 'path'
import { randomUUID } from "crypto";

// Create User
export const createUser = async (req, res) => {
  const { UserUkeyId, Name, Email, Mobile1, Mobile2, Password } = req.body;
  const sequelize = await dbConection();

  try {
    const query = `
      INSERT INTO AdminLogin (UserUkeyId, Name, Email, Mobile1, Mobile2, Password)
      VALUES (:UserUkeyId, :Name, :Email, :Mobile1, :Mobile2, :Password);
    `;

    await sequelize.query(query, {
      replacements: { UserUkeyId, Name, Email, Mobile1, Mobile2, Password },
    });

    res.status(200).json({ message: "User created successfully", Success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message, Success: false });
  } finally {
    await sequelize.close();
  }
};

// Get AdminLogin (with optional filters)
export const getUsers = async (req, res) => {
  const { UserId, UserUkeyId, Name, Email, Mobile1, Mobile2 } = req.query;
  const sequelize = await dbConection();

  try {
    let query = "SELECT * FROM AdminLogin WHERE 1=1";
    const replacements = {};

    if (UserId) {
      query += " AND UserId = :UserId";
      replacements.UserId = UserId;
    }
    if (UserUkeyId) {
      query += " AND UserUkeyId = :UserUkeyId";
      replacements.UserUkeyId = UserUkeyId;
    }
    if (Name) {
      query += " AND Name LIKE :Name";
      replacements.Name = `%${Name}%`;
    }
    if (Email) {
      query += " AND Email = :Email";
      replacements.Email = Email;
    }
    if (Mobile1) {
      query += " AND Mobile1 = :Mobile1";
      replacements.Mobile1 = Mobile1;
    }
    if (Mobile2) {
      query += " AND Mobile2 = :Mobile2";
      replacements.Mobile2 = Mobile2;
    }

    const [results] = await sequelize.query(query, { replacements });
    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  } finally {
    await sequelize.close();
  }
};

// Update User
export const updateUser = async (req, res) => {
  const { UserUkeyId, Name, Email, Mobile1, Mobile2, Password, CustId, UserName, IsActive } = req.body;
  const sequelize = await dbConection();
  const IpAddress = req?.headers['x-forwarded-for'] || req?.socket?.remoteAddress || 'Not Found';

  try {
    const query = `
        UPDATE AdminLogin
        SET Name = :Name,
            Email = :Email,
            Mobile1 = :Mobile1,
            Mobile2 = :Mobile2,
            Password = :Password,
            CustId = :CustId,
            UserName = :UserName,
            IsActive = :IsActive,
            IpAddress = :IpAddress,
            EntryDate = GETDATE()
        WHERE UserUkeyId = :UserUkeyId
    `;

    await sequelize.query(query, {
      replacements: { UserUkeyId, Name, Email, Mobile1, Mobile2, Password, CustId, UserName, IsActive, IpAddress },
    });

    res.status(200).json({ message: "User updated successfully", Success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message, Success: false });
  } finally {
    await sequelize.close();
  }
};

// Delete User
export const deleteUser = async (req, res) => {
  const { UserUkeyId } = req.params;
  const sequelize = await dbConection();

  try {
    const query = "DELETE FROM AdminLogin WHERE UserUkeyId = :UserUkeyId";
    await sequelize.query(query, { replacements: { UserUkeyId } });

    res.status(200).json({ message: "User deleted successfully", Success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message, Success: false });
  } finally {
    await sequelize.close();
  }
};

// LOGIN (Generate JWT)
export const loginUser = async (req, res) => {
  const { UserName = '', Password, Mode = 'Admin', CustomerId = '', Mobile1 = '', Email1 = '' } = req.body;
  const sequelize = await dbConection();

  try {
    let query = ''
    let tokenPayload = {}

    if (Mode == 'Admin') {
      query = `
            SELECT UserUkeyId, Name, Email, Mobile1, Mobile2, CustId, UserName, IsActive FROM AdminLogin WHERE UserName = :UserName AND Password = :Password
        `;
    } else if (Mode == 'Dealer') {
      query = `
            SELECT * FROM dealer WHERE CustomerID = :CustomerId AND Password = :Password
        `
    } else if (Mode == 'User') {
      if (CustomerId) {
        query = `select * from Party where CustomerId = :CustomerId and CustomerPassword = :Password and IsActive = 1`
      } else if (Mobile1) {
        query = `select * from Party where Mobile1 = :Mobile1 and CustomerPassword = :Password and IsActive = 1`
      } else if (Email1) {
        query = `select * from Party where Email1 = :Email1 and CustomerPassword = :Password and IsActive = 1`
      }
    }
    const [user] = await sequelize.query(query, {
      replacements: { UserName, Password, CustomerId, Mobile1, Email1 },
    });

    if (!user || user.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    if (Mode == 'Admin') {
      tokenPayload = {
        UserId: user[0].UserId,
        UserName: user[0].UserName,
        UserUkeyId: user[0].UserUkeyId,
        Email: user[0].Email,
        Role: Mode
      }
    } else if (Mode == 'Dealer') {
      tokenPayload = {
        Role: Mode,
        CustomerId: user[0].CustomerId,
        Mobile1: user[0].MobileNo,
        Email1: user[0].Email,
        UserName: user[0].FirmName
      }
    }

    const token = generateJWTT(tokenPayload);

    res.status(200).json({
      token, ...user[0], Role: Mode, Success: true
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message, Success: false });
  } finally {
    await sequelize.close();
  }
};

export const forgetPassword = async (req, res) => {
  const { Password, Mobile1 } = req.body;   // FIXED typo
  const sequelize = await dbConection();

  try {

    if (!Password || !Mobile1) {
      return res.status(400).json({
        Success: false,
        error: "Password and Mobile1 are required",
      });
    }

    const [result] = await sequelize.query(
      `UPDATE Party 
       SET CustomerPassword = :Password 
       WHERE Mobile1 = :Mobile1 AND IsActive = 1`,
      {
        replacements: { Password, Mobile1 },
      }
    );

    if (result === 0) {
      return res.status(400).json({
        Success: false,
        error: "No active user found with the given mobile number."
      });
    }

    return res.status(200).json({
      Success: true,
      message: "Password updated successfully."
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message, Success: false });
  } finally {
    await sequelize.close();
  }
};

// MetaSigun Up
export const createMetaSignUp = async (req, res) => {
  const {
    CustId,
    SignUkeyId,
    ApplicationID,
    BusinessName,
    BusinessType,
    PAN,
    GSTIN,
    OwnerName,
    Email,
    WhatsAppNumber,
    Website,
    BusinessAddress,
    MetaAppID,
    BusinessPortfolioID,
    WhatsAppBusinessAccountID,
    PhoneNumberID,
    AccessToken,
    ReviewStatus,
    ReviewRemarks,
    MetaBusinessPortfolioStatus,
    MetaBusinessVerification,
    WhatsAppNumberStatus,
    DisplayNameReviewStatus,
    CloudApiRegistrationStatus,
    IsActive = true,
    Flag,
    UserName = req.user?.UserName || "System",
    DocumentsData
  } = req.body;

  const sequelize = await dbConection();
  const transaction = await sequelize.transaction();
  const IpAddress =
    req?.headers["x-forwarded-for"] || req?.socket?.remoteAddress || "Not Found";

  try {
    if (!["A", "U"].includes(Flag)) {
      return res.status(400).json({
        message: "Invalid Flag. Use A for Add or U for Update.",
        Success: false
      });
    }

    if (!PAN || !WhatsAppNumber || !BusinessAddress) {
      return res.status(400).json({
        message: "PAN, WhatsAppNumber and BusinessAddress are required.",
        Success: false
      });
    }

    if (Flag === "U" && !SignUkeyId) {
      return res.status(400).json({
        message: "SignUkeyId is required for update.",
        Success: false
      });
    }

    const files = req.files?.FileName || [];

    let documents = [];
    if (DocumentsData) {
      documents = typeof DocumentsData === "string"
        ? JSON.parse(DocumentsData)
        : DocumentsData;
    }

    if (!Array.isArray(documents)) {
      return res.status(400).json({
        message: "DocumentsData must be a JSON array.",
        Success: false
      });
    }

    if (documents.length !== files.length) {
      return res.status(400).json({
        message: "DocumentsData count and uploaded file count must match.",
        Success: false
      });
    }

    const documentIds = documents.map((x) => x.DocumentUkeyId);
    if (
      documents.some((x) => !x.DocumentUkeyId) ||
      new Set(documentIds).size !== documentIds.length
    ) {
      return res.status(400).json({
        message: "Invalid or duplicate DocumentUkeyId.",
        Success: false
      });
    }

    const parentReplacements = {
      CustId,
      SignUkeyId,
      ApplicationID: ApplicationID || null,
      BusinessName: BusinessName || null,
      BusinessType: BusinessType || null,
      PAN,
      GSTIN: GSTIN || null,
      OwnerName: OwnerName || null,
      Email: Email || null,
      WhatsAppNumber,
      Website: Website || null,
      BusinessAddress,
      MetaAppID: MetaAppID || null,
      BusinessPortfolioID: BusinessPortfolioID || null,
      WhatsAppBusinessAccountID: WhatsAppBusinessAccountID || null,
      PhoneNumberID: PhoneNumberID || null,
      AccessToken: AccessToken || null,
      ReviewStatus: ReviewStatus || null,
      ReviewRemarks: ReviewRemarks || null,
      MetaBusinessPortfolioStatus: MetaBusinessPortfolioStatus || null,
      MetaBusinessVerification: MetaBusinessVerification || null,
      WhatsAppNumberStatus: WhatsAppNumberStatus || null,
      DisplayNameReviewStatus: DisplayNameReviewStatus || null,
      CloudApiRegistrationStatus: CloudApiRegistrationStatus || null,
      IsActive,
      IpAddress,
      UserName,
    };

    let finalSignUkeyId = SignUkeyId;

    if (Flag === "A") {
      const [result] = await sequelize.query(
        `INSERT INTO dbo.MetaSignUp
                (
                    CustId,
                    SignUkeyId,
                    ApplicationID,
                    BusinessName,
                    BusinessType,
                    PAN,
                    GSTIN,
                    OwnerName,
                    Email,
                    WhatsAppNumber,
                    Website,
                    BusinessAddress,
                    MetaAppID,
                    BusinessPortfolioID,
                    WhatsAppBusinessAccountID,
                    PhoneNumberID,
                    AccessToken,
                    ReviewStatus,
                    ReviewRemarks,
                    MetaBusinessPortfolioStatus,
                    MetaBusinessVerification,
                    WhatsAppNumberStatus,
                    DisplayNameReviewStatus,
                    CloudApiRegistrationStatus,
                    IsActive,
                    IpAddress,
                    CreatedAt,
                    CreatedBy,
                    Amount,
                    Flag
                )
                OUTPUT INSERTED.SignUkeyId AS SignUkeyId
                VALUES
                (
                    :CustId,
                    :SignUkeyId,
                    :ApplicationID,
                    :BusinessName,
                    :BusinessType,
                    :PAN,
                    :GSTIN,
                    :OwnerName,
                    :Email,
                    :WhatsAppNumber,
                    :Website,
                    :BusinessAddress,
                    :MetaAppID,
                    :BusinessPortfolioID,
                    :WhatsAppBusinessAccountID,
                    :PhoneNumberID,
                    :AccessToken,
                    :ReviewStatus,
                    :ReviewRemarks,
                    :MetaBusinessPortfolioStatus,
                    :MetaBusinessVerification,
                    :WhatsAppNumberStatus,
                    :DisplayNameReviewStatus,
                    :CloudApiRegistrationStatus,
                    :IsActive,
                    :IpAddress,
                    GETDATE(),
                    :UserName,
                    0,
                    'A'
                )`,
        {
          replacements: parentReplacements,
          transaction
        }
      );

      finalSignUkeyId = result[0]?.SignUkeyId;
      if (!finalSignUkeyId) {
        throw new Error("Unable to generate SignUkeyId.");
      }
    } else {
      const [existing] = await sequelize.query(
        `SELECT SignID
                 FROM dbo.MetaSignUp
                 WHERE SignUkeyId = :SignUkeyId`,
        {
          replacements: { SignUkeyId },
          transaction
        }
      );

      if (!existing.length) {
        return res.status(404).json({
          message: "Meta Signup record not found.",
          Success: false
        });
      }

      await sequelize.query(
        `UPDATE dbo.MetaSignUp
                 SET
                    ApplicationID = :ApplicationID,
                    BusinessName = :BusinessName,
                    BusinessType = :BusinessType,
                    PAN = :PAN,
                    GSTIN = :GSTIN,
                    OwnerName = :OwnerName,
                    Email = :Email,
                    WhatsAppNumber = :WhatsAppNumber,
                    Website = :Website,
                    BusinessAddress = :BusinessAddress,
                    MetaAppID = COALESCE(:MetaAppID, MetaAppID),
                    BusinessPortfolioID = :BusinessPortfolioID,
                    WhatsAppBusinessAccountID = :WhatsAppBusinessAccountID,
                    PhoneNumberID = :PhoneNumberID,
                    AccessToken = :AccessToken,
                    ReviewStatus = :ReviewStatus,
                    ReviewRemarks = :ReviewRemarks,
                    MetaBusinessPortfolioStatus = :MetaBusinessPortfolioStatus,
                    MetaBusinessVerification = :MetaBusinessVerification,
                    WhatsAppNumberStatus = :WhatsAppNumberStatus,
                    DisplayNameReviewStatus = :DisplayNameReviewStatus,
                    CloudApiRegistrationStatus = :CloudApiRegistrationStatus,
                    IsActive = :IsActive,
                    IpAddress = :IpAddress,
                    UpdatedAt = GETDATE(),
                    UpdatedBy = :UserName,
                    Flag = 'U'
                 WHERE SignUkeyId = :SignUkeyId AND CustId = :CustId`,
        {
          replacements: parentReplacements,
          transaction
        }
      );
    }

    // INSERT / UPDATE DOCUMENTS
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const document = documents[i];

      const FilePath = `https://taxfileapi.myeventz.in/MetaDocument/${file.filename}`;

      // console.log('FilePath :>> ', FilePath);

      await sequelize.query(
        `IF EXISTS
                (
                    SELECT 1
                    FROM dbo.MetaFileMaster
                    WHERE SignUkeyId = :SignUkeyId
                    AND DocumentUkeyId = :DocumentUkeyId
                )
                BEGIN
                    UPDATE dbo.MetaFileMaster
                    SET
                        FileName = :FileName,
                        OriginalFileName = :OriginalFileName,
                        FilePath = :FilePath,
                        FileType = :FileType,
                        FileSize = :FileSize,
                        IsActive = 1,
                        UploadedAt = GETDATE(),
                        UpdatedAt = GETDATE(),
                        UpdatedBy = :UserName,
                        IpAddress = :IpAddress,
                        Flag = 'U'
                    WHERE SignUkeyId = :SignUkeyId
                    AND DocumentUkeyId = :DocumentUkeyId
                END
                ELSE
                BEGIN
                    INSERT INTO dbo.MetaFileMaster
                    (
                        SignUkeyId,
                        DocumentUkeyId,
                        OriginalFileName,
                        FileName,
                        FilePath,
                        FileType,
                        FileSize,
                        IsActive,
                        UploadedAt,
                        CreatedAt,
                        CreatedBy,
                        IpAddress,
                        Flag
                    )
                    VALUES
                    (
                        :SignUkeyId,
                        :DocumentUkeyId,
                        :OriginalFileName,
                        :FileName,
                        :FilePath,
                        :FileType,
                        :FileSize,
                        1,
                        GETDATE(),
                        GETDATE(),
                        :UserName,
                        :IpAddress,
                        'A'
                    )
                END`,
        {
          replacements: {
            SignUkeyId: finalSignUkeyId,
            DocumentUkeyId: document.DocumentUkeyId,
            OriginalFileName: document.OriginalFileName,
            FileName: file.filename,
            FilePath: FilePath,
            FileType: file.mimetype,
            FileSize: file.size,
            IpAddress,
            UserName
          },
          transaction
        }
      );
    }

    await transaction.commit();

    return res.status(200).json({
      message:
        Flag === "A"
          ? "Meta Signup created successfully"
          : "Meta Signup updated successfully",
      SignUkeyId: finalSignUkeyId,
      TotalDocuments: files.length,
      Success: true
    });
  } catch (err) {
    if (!transaction.finished) {
      await transaction.rollback();

      const uploadedFiles = Array.isArray(req.files?.FileName)
        ? req.files.FileName
        : [];
      uploadedFiles.forEach((file) => {
        const filePath = `./media/MetaDocument/${file.filename}`;
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      });
    }

    console.error("Meta Signup Error:", err);

    return res.status(500).json({
      error: err.message,
      Success: false
    });
  } finally {
    await sequelize.close();
  }
};

export const getMetaSignUp = async (req, res) => {
  const {
    SignUkeyId,
    BusinessType,
    CustId,
    PAN,
    GSTIN,
    Page,
    PageSize
  } = req.query;

  const sequelize = await dbConection();

  try {
    let query = `SELECT * FROM dbo.MetaSignUp WHERE 1=1`;
    let countQuery = `SELECT COUNT(*) AS totalCount FROM dbo.MetaSignUp WHERE 1=1`;
    const replacements = {};

    // Filters
    if (SignUkeyId) {
      query += " AND SignUkeyId = :SignUkeyId";
      countQuery += " AND SignUkeyId = :SignUkeyId";
      replacements.SignUkeyId = SignUkeyId;
    }

    if (CustId) {
      query += " AND CustId = :CustId";
      countQuery += " AND CustId = :CustId";
      replacements.CustId = CustId;
    }

    if (BusinessType) {
      query += " AND BusinessType = :BusinessType";
      countQuery += " AND BusinessType = :BusinessType";
      replacements.BusinessType = BusinessType;
    }

    if (PAN) {
      query += " AND PAN = :PAN";
      countQuery += " AND PAN = :PAN";
      replacements.PAN = PAN;
    }

    if (GSTIN) {
      query += " AND GSTIN = :GSTIN";
      countQuery += " AND GSTIN = :GSTIN";
      replacements.GSTIN = GSTIN;
    }

    // Total count
    const [countResult] = await sequelize.query(countQuery, { replacements });
    const totalCount = countResult[0]?.totalCount || 0;

    // Sorting (latest first)
    query += " ORDER BY COALESCE(UpdatedAt, CreatedAt) DESC, SignID DESC";

    // Pagination
    const pageNum = parseInt(Page, 10);
    const pageSizeNum = parseInt(PageSize, 10);
    if (!isNaN(pageNum) && !isNaN(pageSizeNum) && pageNum > 0 && pageSizeNum > 0) {
      const offset = (pageNum - 1) * pageSizeNum;
      query += " OFFSET :offset ROWS FETCH NEXT :pageSize ROWS ONLY";
      replacements.offset = offset;
      replacements.pageSize = pageSizeNum;
    }

    // Fetch results
    const [results] = await sequelize.query(query, { replacements });

    let finalResponseData = [];

    if (results.length > 0) {
      const masterUkeyIds = results.map(d => d.SignUkeyId);

      const [Document] = await sequelize.query(`
                SELECT FileName, DocumentUkeyId, SignUkeyId FROM MetaFileMaster
                WHERE SignUkeyId IN (:masterUkeyIds)
            `, { replacements: { masterUkeyIds } });

      finalResponseData = results.map(master => {
        const filteredData = Document.filter(child => child.SignUkeyId === master.SignUkeyId)
        return {
          ...master,
          Document: filteredData.length > 0 ? filteredData : [],
        };
      });
    }

    res.status(200).json({
      data: finalResponseData,
      totalCount,
      Success: true
    });
  } catch (err) {
    console.error("Error fetching meta signups:", err);
    res.status(500).json({ error: err.message, Success: false });
  } finally {
    await sequelize.close();
  }
};

export const sendMetaMessageLog = async (req, res) => {

  const { CustId, WaMessageID, MessageType, TemplateName, MobileNumber, SentStatus, CustomerName, Token, SenderName } = req.body;

  const sequelize = await dbConection();

  let transaction;
  let charge;

  const uniqueKey = randomUUID();

  console.log('uniqueKey :>> ', uniqueKey);

  try {

    // 1. VALIDATION
    if (!CustId || !MessageType) {
      return res.status(400).json({
        message: "Required Fields Missing CustId And MessageType.",
        Success: false
      });
    }

    // 2. CHECK DUPLICATE MESSAGE
    const [duplicate] = await sequelize.query(
      `SELECT LogID, LogUKeyID, WAMessageID, SentStatus
       FROM dbo.MetaMessageLog
       WHERE LogUKeyID = :LogUKeyID`,
      {
        replacements: { LogUKeyID: uniqueKey }
      }
    );

    if (duplicate.length) {
      return res.status(200).json({
        message: "Message already processed.",
        Data: duplicate[0],
        Success: true
      });
    }

    // 3. START DATABASE TRANSACTION
    transaction = await sequelize.transaction();

    // 4. GET SIGNUP AND META DETAILS
    const [signup] = await sequelize.query(
      `SELECT
          SignID,
          CustId,
          SignUkeyId,
          Amount,
          AccessToken,
          PhoneNumberID,
          IsActive
       FROM dbo.MetaSignUp
       WHERE CustId = :CustId
         AND IsActive = 1`,
      {
        replacements: { CustId },
        transaction
      }
    );

    if (!signup.length) {
      throw new Error("Meta Signup record not found or inactive.");
    }

    const metaAccount = signup[0];

    console.log('metaAccount :>> ', metaAccount);

    // 5. GET MESSAGE RATE
    const [rateData] = await sequelize.query(
      `SELECT TOP 1
          UtilityID,
          MessageType,
          CustomerRate
       FROM dbo.MetaUtilityMaster
       WHERE MessageType = :MessageType
         AND IsActive = 1
       ORDER BY UtilityID DESC`,
      {
        replacements: {
          MessageType,
        },
        transaction
      }
    );

    if (!rateData.length) {
      throw new Error("Message rate not configured.");
    }

    const rateID = rateData[0].UtilityID;
    charge = Number(rateData[0].CustomerRate);

    // 6. GET / CREATE WALLET
    const [wallet] = await sequelize.query(
      `SELECT * FROM dbo.WalletMaster
       WHERE CustID = :CustId`,
      {
        replacements: { CustId },
        transaction
      }
    );

    const signupBalance = Number(metaAccount.Amount);

    if (!wallet.length) {

      await sequelize.query(
        `INSERT INTO dbo.WalletMaster
        (
          CustID,
          OpeningBalance,
          TotalCredit,
          TotalDebit,
          AvailableBalance,
          CreatedAt
        )
        VALUES
        (
          :CustId,
          :Balance,
          0,
          0,
          :Balance,
          GETDATE()
        )`,
        {
          replacements: {
            CustId,
            Balance: signupBalance
          },
          transaction
        }
      );
    }

    // 7. CALCULATE NEW BALANCE
    const previousBalance = signupBalance;
    const closingBalance = previousBalance - charge;

    // 8. UPDATE SIGNUP MAIN BALANCE

    await sequelize.query(
      `UPDATE dbo.MetaSignUp
       SET Amount = :ClosingBalance,
           UpdatedAt = GETDATE(),
           UpdatedBy = 'WhatsApp API'
       WHERE CustId = :CustId`,
      {
        replacements: {
          ClosingBalance: closingBalance,
          CustId
        },
        transaction
      }
    );

    // 9. UPDATE WALLET MASTER

    await sequelize.query(
      `UPDATE dbo.WalletMaster
       SET AvailableBalance = :ClosingBalance,
           TotalDebit = TotalDebit + :Charge,
           UpdatedAt = GETDATE()
       WHERE CustID = :CustId`,
      {
        replacements: {
          ClosingBalance: closingBalance,
          Charge: charge,
          CustId
        },
        transaction
      }
    );

    // 10. INSERT MESSAGE LOG

    const [insertLog] = await sequelize.query(
      `INSERT INTO dbo.MetaMessageLog
      (
        CustID,
        MessageType,
        SentStatus,
        TemplateName,
        MobileNumber,
        WaMessageID,
        LogUKeyID,
        RateID,
        MessageRate,
        BillingStatus,
        CreatedAt,
        CustomerName,
        Token,
        SenderName
      )
      OUTPUT INSERTED.LogID AS LogID
      VALUES
      (
        :CustId,
        :MessageType,
        :SentStatus,
        :TemplateName,
        :MobileNumber,
        :WaMessageID,
        :LogUKeyID,
        :RateID,
        :MessageRate,
        'RESERVED',
        GETDATE(),
        :CustomerName,
        :Token,
        :SenderName
      )`,
      {
        replacements: {
          CustId,
          MessageType,
          SentStatus: SentStatus || 'PENDING',
          TemplateName,
          MobileNumber,
          WaMessageID: WaMessageID || '',
          LogUKeyID: uniqueKey,
          RateID: rateID,
          MessageRate: charge,
          CustomerName : CustomerName || '',
          Token : Token || '',
          SenderName : SenderName || ''

        },
        transaction
      }
    );

    // 11. INSERT WALLET TRANSACTION
    await sequelize.query(
      `INSERT INTO dbo.WalletTransaction
      (
        CustID,
        TransactionType,
        TransactionDate,
        Credit,
        Debit,
        PreviousBalance,
        ClosingBalance,
        ReferenceID,
        Description,
        CreatedAt
      )
      VALUES
      (
        :CustId,
        'MESSAGE',
        GETDATE(),
        0,
        :Charge,
        :PreviousBalance,
        :ClosingBalance,
        :ReferenceID,
        'WhatsApp Message Charge',
        GETDATE()
      )`,
      {
        replacements: {
          CustId,
          Charge: charge,
          PreviousBalance: previousBalance,
          ClosingBalance: closingBalance,
          ReferenceID: uniqueKey
        },
        transaction
      }
    );

    // 12. COMMIT DATABASE TRANSACTION
    await transaction.commit();

    // 15. SUCCESS RESPONSE
    return res.status(200).json({
      message: "WhatsApp Message Sent Successfully",

      Data: {
        CustId,
        UKeyID: uniqueKey,
        WaMessageID,
        MessageType,
        TemplateName,
        MobileNumber,
        MessageRate: charge,
        PreviousBalance: previousBalance,
        ClosingBalance: closingBalance
      },

      Success: true
    });

  } catch (err) {

    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    console.error("Meta Send Message Error:", err);

    return res.status(500).json({
      message: err.message,
      Success: false
    });

  }
};

export const rechargeMetaWallet = async (req, res) => {
  const { CustId, Amount } = req.body;

  const sequelize = await dbConection();
  let transaction;

  try {
    // VALIDATION

    if (!CustId && !Amount) {
      return res.status(400).json({
        message: "CustId and Amount Are Required.",
        Success: false
      });
    }

    const uniqueKey = randomUUID();
    const rechargeAmount = Number(Amount);

    if (
      !Number.isFinite(rechargeAmount) ||
      rechargeAmount <= 0
    ) {
      return res.status(400).json({
        message: "Recharge Amount must be greater than zero.",
        Success: false
      });
    }

    transaction = await sequelize.transaction();

    // GET CUSTOMER WALLET WITH LOCK
    let [wallet] = await sequelize.query(
      `SELECT
                WalletID,
                CustId,
                OpeningBalance,
                TotalCredit,
                TotalDebit,
                AvailableBalance
             FROM dbo.WalletMaster 
             WHERE CustId = :CustId`,
      {
        replacements: { CustId },
        transaction
      }
    );

    console.log('wallet :>> ', wallet);

    if (!wallet.length) {

      [wallet] = await sequelize.query(
        `INSERT INTO dbo.WalletMaster
        (
          CustID,
          OpeningBalance,
          TotalCredit,
          TotalDebit,
          AvailableBalance,
          CreatedAt
        )
        OUTPUT INSERTED.AvailableBalance AS AvailableBalance
        VALUES
        (
          :CustId,
          0,
          0,
          0,
          0,
          GETDATE()
        )`,
        {
          replacements: {
            CustId,
          },
          transaction
        }
      );
    }

    console.log('wallet :>> ', wallet);

    // if (!wallet.length) {
    //   await transaction.rollback();

    //   return res.status(404).json({
    //     message: "Customer wallet not found.",
    //     Success: false
    //   });
    // }

    const previousBalance = Number(
      wallet[0].AvailableBalance
    );

    const totalCredit = Number(
      wallet[0].TotalCredit
    );

    const closingBalance = previousBalance + rechargeAmount;

    // 10. INSERT MESSAGE LOG
    const [insertLog] = await sequelize.query(
      `INSERT INTO dbo.MetaMessageLog
      (
        CustID,
        MessageType,
        SentStatus,
        TemplateName,
        MobileNumber,
        WaMessageID,
        LogUKeyID,
        RateID,
        MessageRate,
        BillingStatus,
        CreatedAt
      )
      OUTPUT INSERTED.LogUKeyID AS LogUKeyID
      VALUES
      (
        :CustId,
        'RECHARGE',
        '',
        'MESSAGE RECHARGE',
        '',
        '',
        :LogUKeyID,
        0,
        0,
        'RESERVED',
        GETDATE()
      )`,
      {
        replacements: {
          CustId,
          LogUKeyID: uniqueKey,
        },
        transaction
      }
    );

    console.log('insertLog :>> ', insertLog);

    // UPDATE WALLET MASTER
    await sequelize.query(
      `UPDATE dbo.WalletMaster
             SET
                TotalCredit = TotalCredit + :Amount,
                AvailableBalance = AvailableBalance + :Amount,
                UpdatedAt = GETDATE()
             WHERE CustId = :CustId`,
      {
        replacements: {
          CustId,
          Amount: rechargeAmount
        },
        transaction
      }
    );

    // UPDATE META SIGNUP MAIN AMOUNT

    const [signup] = await sequelize.query(
      `SELECT SignID FROM dbo.MetaSignUp WHERE CustId = :CustId`,
      {
        replacements: { CustId },
        transaction
      }
    );

    if (!signup.length) {
      throw new Error("Meta Signup record not found.");
    }

    await sequelize.query(
      `UPDATE dbo.MetaSignUp
             SET
                Amount = Amount + :Amount,
                UpdatedAt = GETDATE()
             WHERE CustId = :CustId`,
      {
        replacements: {
          CustId,
          Amount: rechargeAmount
        },
        transaction
      }
    );

    // INSERT WALLET TRANSACTION HISTORY

    const [transactionResult] = await sequelize.query(
      `INSERT INTO dbo.WalletTransaction
            (
                TransactionDate,
                CustId,
                TransactionType,
                Credit,
                Debit,
                PreviousBalance,
                ClosingBalance,
                ReferenceID,
                Description,
                CreatedAt
            )
            OUTPUT INSERTED.TransactionID AS TransactionID
            VALUES
            (
                GETDATE(),
                :CustId,
                'RECHARGE',
                :Amount,
                0,
                :PreviousBalance,
                :ClosingBalance,
                :ReferenceID,
                'Wallet Recharge',
                GETDATE()
            )`,
      {
        replacements: {
          CustId,
          Amount: rechargeAmount,
          PreviousBalance: previousBalance,
          ClosingBalance: closingBalance,
          ReferenceID: insertLog[0]?.LogUKeyID || '',
        },
        transaction
      }
    );

    await transaction.commit();

    return res.status(200).json({
      message: "Wallet recharged successfully.",
      Success: true,

      Data: {
        TransactionID: transactionResult[0]?.TransactionID,
        CustId,
        TransactionType: "RECHARGE",
        RechargeAmount: rechargeAmount,
        PreviousBalance: previousBalance,
        AvailableBalance: closingBalance,
        ReferenceID: insertLog[0]?.LogUKeyID || '',
      }
    });

  } catch (err) {

    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    console.error("Wallet Recharge Error:", err);

    return res.status(500).json({
      message: err.message,
      Success: false
    });

  } finally {
  }
};

export const getWalletTransactionList = async (req, res) => {

  const sequelize = await dbConection();

  try {

    const { CustID } = req.query;

    if (!CustID) {
      return res.status(400).json({
        message: "CustID Is Required.",
        Success: false
      });
    }

    // TOTAL CREDIT, DEBIT AND BALANCE
    const [summary] = await sequelize.query(`
            SELECT
                CustID,
                ISNULL(SUM(Credit), 0) AS TotalCredit,
                ISNULL(SUM(Debit), 0) AS TotalDebit,
                ISNULL(SUM(Credit - Debit), 0) AS ClosingBalance
            FROM dbo.WalletTransaction
            WHERE CustID = :CustID
            GROUP BY CustID
        `, {
      replacements: { CustID }
    });

    // WALLET TRANSACTION LIST WITH MESSAGE LOG
    const [result] = await sequelize.query(`
            SELECT
                WT.TransactionID,
                WT.TransactionDate,
                WT.CustID,
                WT.TransactionType,
                WT.Credit,
                WT.Debit,
                WT.PreviousBalance,
                WT.ClosingBalance,
                WT.ReferenceID,
                WT.Description,
                WT.CreatedAt,

                ML.LogID,
                ML.LogUKeyID,
                ML.MessageType,
                ML.SentStatus,
                ML.TemplateName,
                ML.MobileNumber,
                ML.WAMessageID,
                ML.RateID,
                ML.MessageRate,
                ML.BillingStatus,
                ML.ErrorMessage,
                ML.CustomerName,
                ML.Token,
                ML.SenderName

            FROM dbo.WalletTransaction WT

            LEFT JOIN dbo.MetaMessageLog ML
                ON WT.ReferenceID = ML.LogUKeyID
                AND WT.CustID = ML.CustID
            WHERE WT.CustID = :CustID

            ORDER BY WT.CreatedAt ASC
        `, {
      replacements: { CustID }
    });

    return res.status(200).json({
      Message: "Wallet transactions fetched successfully",

      Summary: summary[0] || {
        CustID,
        TotalCredit: 0,
        TotalDebit: 0,
        ClosingBalance: 0
      },

      Data: result,
      TotalRecords: result.length,
      Success: true
    });

  } catch (err) {

    console.error("Get Wallet Transaction List Error:", err);

    return res.status(500).json({
      message: err.message,
      Success: false
    });

  } finally {
    await sequelize.close();
  }
};

export const uploadMetaFiles = async (req, res) => {
  try {

    const sequelize = await dbConection();
    const { CustId } = req.body;
    const transaction = await sequelize.transaction();

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please upload at least one file"
      });
    }

    const uploadedFiles = [];

    const FileName = req.files?.FileName || [];

    for (const file of FileName) {

      console.log('file :>> ', file);
      const DocumentUkeyId = crypto.randomUUID();
      // const FilePath = path.resolve("media", "MetaDocument", file.filename);
      const FilePath = `https://taxfileapi.myeventz.in/MetaDocument/${file.filename}`;
      const [SignUkeyId] = await sequelize.query(
        `SELECT SignUkeyId
                 FROM dbo.MetaSignUp
                 WHERE CustId = :CustId`,
        {
          replacements: { CustId },
          type: sequelize.QueryTypes.SELECT,
        }
      );

      console.log('SignUkeyId :>> ', SignUkeyId);

      const result = await sequelize.query(
        `INSERT INTO dbo.MetaFileMaster
                (
                    DocumentUkeyId,
                    SignUkeyId,
                    FileName,
                    OriginalFileName,
                    FilePath,
                    FileType,
                    FileSize,
                    IsActive,
                    UploadedAt,
                    IpAddress,
                    CreatedAt,
                    CreatedBy,
                    IsRequired,
                    Flag
                )
                OUTPUT
                  INSERTED.SignUkeyId,
                  INSERTED.FileName,
                  INSERTED.OriginalFileName,
                  INSERTED.FilePath,
                  INSERTED.UploadedAt,
                  INSERTED.CreatedAt
                VALUES
                (
                    :DocumentUkeyId,
                    :SignUkeyId,
                    :FileName,
                    :OriginalFileName,
                    :FilePath,
                    :FileType,
                    :FileSize,
                    1,
                    GETDATE(),
                    :IpAddress,
                    GETDATE(),
                    :CreatedBy,
                    0,
                    'A'
                )`,
        {
          replacements: {
            DocumentUkeyId,
            SignUkeyId: SignUkeyId?.SignUkeyId || null,
            FileName: file.filename,
            OriginalFileName: file.originalname,
            FilePath,
            FileType: file.mimetype,
            FileSize: file.size,
            IpAddress: req.ip,
            CreatedBy: req.user?.UserName || "System"
          },
          type: sequelize.QueryTypes.INSERT,
          transaction
        }
      );

      uploadedFiles.push(result[0][0]);
    }

    await transaction.commit();

    return res.status(201).json({
      success: true,
      message: "Files uploaded successfully",
      data: uploadedFiles
    });

  } catch (error) {
    console.error("META FILE UPLOAD ERROR:", error);

    if (!transaction.finished) {
      await transaction.rollback();
      // Remove uploaded files if database insertion fails
      const uploadedFiles = Array.isArray(req.files?.FileName)
        ? req.files.FileName
        : [];
      uploadedFiles.forEach((file) => {
        const filePath = `./media/MetaDocument/${file.filename}`;
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

