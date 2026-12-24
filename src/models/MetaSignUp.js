import { DataTypes } from "sequelize";
import { dbConection } from "../config/db.js";

const sequelize = await dbConection();

const MetaSignUpModel = sequelize.define("MetaSignUp", {
    SignID: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
    },
    SignUkeyId: {
        type: DataTypes.STRING(200),
        allowNull: false,
        defaultValue: DataTypes.UUIDV4,
    },
    BusinessName: DataTypes.STRING(300),
    BusinessType: DataTypes.STRING(100),
    PAN: {
        type: DataTypes.STRING(50),
        allowNull: false,
    },
    GSTIN: DataTypes.STRING(50),
    OwnerName: DataTypes.STRING(200),
    Email: DataTypes.STRING(200),
    WhatsAppNumber: {
        type: DataTypes.STRING(20),
        allowNull: false,
    },
    Website: DataTypes.STRING(300),
    BusinessAddress: {
        type: DataTypes.STRING(1000),
        allowNull: false,
    },
    IsActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
    },
    IpAddress: DataTypes.STRING(200),
    CreatedAt: DataTypes.DATE,
    UpdatedAt: DataTypes.DATE,
    CreatedBy: DataTypes.STRING(200),
    UpdatedBy: DataTypes.STRING(200),
    Flag: DataTypes.STRING(4),
}, {
    tableName: "MetaSignUp",
    timestamps: false,
    freezeTableName: true,
});

export default MetaSignUpModel;