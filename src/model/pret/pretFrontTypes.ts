export interface MemberProfile {
    id: number;
    matricule: number;
    fullName: string;
    fullNameAr?: string | null;
    cin?: string | null;
    email?: string | null;
    gsm?: string | null;
    adresse?: string | null;
    rib?: string | null;
    ribStatus?: string | null;
    population: 'ACTIVE' | 'RETIRED' | string;
    grade?: number | null;
    gradeRaw?: string | null;
    gradeLabel: string;
    direction?: string | null;
    genre?: string | null;
    situationFamille?: string | null;
    dateNaissance?: string | null;
    dateAdhesion?: string | null;
    dateRetraite?: string | null;
    hasImpayes: boolean;
    nbrEnfants?: number | null;
}

export interface AdvantageItem {
    icon?: string;
    titleFr: string;
    titleAr?: string | null;
    descFr?: string | null;
    descAr?: string | null;
}

export interface ResolvedFormula {
    rangeId: number;
    label?: string | null;
    labelAr?: string | null;
    benefitKind: 'PRET' | 'DON' | string;
    beneficiaryType: string;
    calculationMode: 'RANGE' | 'FIXED' | 'PERCENTAGE' | string;
    minAmount: number;
    maxAmount: number;
    stepAmount: number;
    percentageRate?: number | null;
    maxYears?: number | null;
    maxMonths?: number | null;
    allocatedPlaces?: number | null;
    allocatedBudget?: number | null;
}

export interface EligibilityRuleEval {
    ruleId?: number | null;
    code: string;
    ruleType: string;
    label: string;
    labelAr?: string | null;
    passed: boolean;
    effect: string;
    examinedValue?: string | null;
    failureMessage?: string | null;
    failureMessageAr?: string | null;
}

export interface EligibilityResult {
    eligible: boolean;
    blockingMessages: string[];
    blockingMessagesAr: string[];
    evaluations: EligibilityRuleEval[];
}

export interface CatalogPrestation {
    prestationId: number;
    versionId: number;
    code: string;
    typeCode?: string | null;
    typeLabel?: string | null;
    label: string;
    labelAr?: string | null;
    tagline?: string | null;
    taglineAr?: string | null;
    description?: string | null;
    descriptionAr?: string | null;
    icon?: string | null;
    color?: string | null;
    badge?: string | null;
    badgeAr?: string | null;
    campaignTitle: string;
    campaignTitleAr?: string | null;
    versionNumber: string;
    startDate?: string | null;
    startTime?: string | null;
    endDate?: string | null;
    endTime?: string | null;
    nature: 'PRET' | 'DON' | 'PRET_DON' | string;
    processingMode: 'MANUAL' | 'AUTOMATIC' | string;
    annualRate: number;
    budget?: number | null;
    maxPlaces?: number | null;
    advantages: AdvantageItem[];
    resolvedFormula?: ResolvedFormula | null;
    eligibility: EligibilityResult;
    frontStepsCount: number;
    activeRequestId?: number | null;
    activeRequestStatus?: string | null;
    active?: boolean;
    versionStatus?: 'PUBLIEE' | 'CLOTUREE' | string;
}

export interface RepaymentOption {
    id: number;
    beneficiaryType: string;
    mode: string;
    minInstalments: number;
    maxInstalments: number;
    frequency: string;
    minGrade?: number | null;
    maxGrade?: number | null;
    amountCap?: number | null;
    rangeId?: number | null;
}

export interface ChargeItem {
    id: number;
    code: string;
    chargeType: string;
    ratePercent?: number | null;
    fixedAmount?: number | null;
    minCapital?: number | null;
    maxCapital?: number | null;
    beneficiaryType: string;
    description?: string | null;
    descriptionAr?: string | null;
    toConfirm: boolean;
    conditionField?: string | null;
    conditionOperator?: string | null;
    conditionValue?: string | null;
    conditionValueMax?: string | null;
}

export interface CustomParamItem {
    id: number;
    code: string;
    label: string;
    labelAr?: string | null;
    category: 'INFO' | 'SAISIE' | string;
    valueType: string;
    defaultValue?: string | null;
    unit?: string | null;
    options: string[];
    required: boolean;
    helpText?: string | null;
    helpTextAr?: string | null;
    stepCode?: string | null;
    visibleFront: boolean;
    displayOrder?: number | null;
}

export interface RequiredDocItem {
    id: number;
    code: string;
    label: string;
    labelAr?: string | null;
    description?: string | null;
    descriptionAr?: string | null;
    mandatory: boolean;
    documentPhase: 'PHASE_1' | 'PHASE_2' | string;
    extensions?: string | null;
    maxSizeBytes?: number | null;
    condition: string;
    displayOrder?: number | null;
}

export interface WizardStepItem {
    id: number;
    code: string;
    stepType: string;
    label: string;
    labelAr?: string | null;
    description?: string | null;
    descriptionAr?: string | null;
    consentText?: string | null;
    consentTextAr?: string | null;
    mandatory: boolean;
    stepOrder: number;
    condition: string;
}

export interface WorkflowStepItem {
    id: number;
    code: string;
    frontofficeLabel: string;
    frontofficeLabelAr?: string | null;
    frontDescription?: string | null;
    frontDescriptionAr?: string | null;
    stepOrder: number;
    responsibleRole: string;
    expectedMemberAction: string;
    condition: string;
    badgeKind: string;
    initialState: boolean;
    finalState: boolean;
}

export interface CatalogDetail {
    prestation: CatalogPrestation;
    memberProfile: MemberProfile;
    resolvedFormula?: ResolvedFormula | null;
    eligibility: EligibilityResult;
    repaymentOptions: RepaymentOption[];
    charges: ChargeItem[];
    customParameters: CustomParamItem[];
    requiredDocuments: RequiredDocItem[];
    frontSteps: WizardStepItem[];
    allowWithdrawal: boolean;
    withdrawalStatuses: string[];
    notaryRibPhase?: 'NONE' | 'CREATION' | 'COMPLEMENT' | string;
    matchingFormulas?: ResolvedFormula[];
    workflowSteps?: WorkflowStepItem[];
}

export interface AmortizationLine {
    number: number;
    dueDate: string;
    amount: number;
    principal: number;
    interest: number;
    remainingBalance: number;
}

export interface AmortizationPreview {
    benefitKind: 'PRET' | 'DON' | string;
    grantedAmount: number;
    instalments: number;
    repaymentMode: string;
    frequency: string;
    annualRate: number;
    instalmentAmount: number;
    processingFee: number;
    insuranceAmount: number;
    totalCharges: number;
    netDisbursed: number;
    firstDueDate?: string | null;
    lastDueDate?: string | null;
    schedule: AmortizationLine[];
    qcApplicable?: boolean;
    currentQc?: number | null;
    qcAfterInstalment?: number | null;
    qcThreshold?: number | null;
    qcCompliant?: boolean;
    qcMessage?: string | null;
    maxInstalmentsByRetirement?: number | null;
}

export interface UploadedFileResponse {
    fileId: number;
    storageKey: string;
    originalName: string;
    contentType: string;
    sizeBytes: number;
}

export interface SubmitDemandePayload {
    versionId: number;
    rangeId?: number | null;
    requestedAmount?: number | null;
    declaredBaseAmount?: number | null;
    instalments?: number | null;
    repaymentMode?: string | null;
    purpose?: string | null;
    notarySurname?: string | null;
    notaryGivenName?: string | null;
    notaryEmail?: string | null;
    notaryPhone?: string | null;
    notaryAddress?: string | null;
    notaryRib?: string | null;
    notaryDocumentFileId?: number | null;
    customParameters: Record<string, string>;
    consents: { consentType: string; accepted: boolean; consentText: string }[];
    uploadedDocuments: { requiredDocumentId: number; fileId: number }[];
}

export interface MemberDemandeSummary {
    id: number;
    dossierNumber: string;
    versionId: number;
    prestationCode?: string | null;
    prestationLabel: string;
    prestationLabelAr?: string | null;
    campaignTitle?: string | null;
    nature: string;
    requestedAmount: number;
    instalments?: number | null;
    repaymentMode?: string | null;
    instalmentAmount?: number | null;
    netDisbursed?: number | null;
    statusCode: string;
    frontStatusLabel: string;
    frontStatusLabelAr?: string | null;
    frontStatusDescription?: string | null;
    badgeKind: string;
    expectedMemberAction: 'WAIT' | 'RESCAN_DOC' | 'UPLOAD_PHASE2_DOC' | 'NONE' | string;
    canWithdraw: boolean;
    finalState: boolean;
    submittedDate?: string | null;
    updatedAtUtc?: string | null;
}

export interface DemandeHistoryItem {
    id: number;
    previousStatus?: string | null;
    newStatus: string;
    frontStatusLabel: string;
    actorName?: string | null;
    actorRole?: string | null;
    comment?: string | null;
    actionAtUtc: string;
}

export interface DemandeDocumentItem {
    demandeDocumentId: number;
    requiredDocumentId: number;
    documentCode?: string | null;
    nature: string;
    mandatory: boolean;
    documentPhase: string;
    latestFileId?: number | null;
    latestFileName?: string | null;
    latestVersionNumber?: number | null;
    latestStatus?: string | null;
    uploadedAtUtc?: string | null;
}

export interface DemandeScheduleLine {
    number: number;
    dueDate: string;
    amount: number;
    principal: number;
    charges: number;
    status: string;
    remainingBalance?: number;
}

export interface DemandeContract {
    id: number;
    contractNumber: string;
    grantedAmount: number;
    instalments: number;
    rate: number;
    fees: number;
    insurance: number;
    contribution: number;
    effectiveDate: string;
    status: string;
    schedule: DemandeScheduleLine[];
}

export interface DemandeRejectionItem {
    id: number;
    reasonCode?: string | null;
    reasonLabel: string;
    reasonLabelAr?: string | null;
    comment?: string | null;
    recordedAtUtc: string;
}

export interface MemberDemandeDetail {
    summary: MemberDemandeSummary;
    ribSnapshot?: string | null;
    gradeSnapshot?: number | null;
    purpose?: string | null;
    processingFee?: number | null;
    insuranceAmount?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    lastMessage?: string | null;
    customParameters: Record<string, string>;
    documents: DemandeDocumentItem[];
    history: DemandeHistoryItem[];
    contract?: DemandeContract | null;
    workflowSteps?: WorkflowStepItem[];
    rejections?: DemandeRejectionItem[];
}
