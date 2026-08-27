const escapeCsv = (value) => {
    const text = String(value ??
        "");
    return /[;"\r\n]/.test(text)
        ? `"${text.replace(/"/g, '""')}"`
        : text;
};
export class VcadReportWriter {
    toJson(result) {
        return JSON.stringify(result, null, 2);
    }
    bomToCsv(result) {
        const header = [
            "Categorie",
            "Cod",
            "Descriere",
            "Parametri",
            "Cantitate",
            "UM",
            "Încredere",
            "Status",
        ];
        const rows = result.bom.map((line) => this.bomRow(line));
        return [
            header,
            ...rows,
        ]
            .map((row) => row.map(escapeCsv).join(";"))
            .join("\r\n");
    }
    unresolvedToCsv(result) {
        const rows = [
            [
                "Categorie",
                "ID",
                "Sistem",
                "Descriere",
                "Surse",
            ],
            ...result.unresolved.map((item) => [
                item.category,
                item.id,
                item.systemId ??
                    "",
                item.description,
                item.sourceIds.join(" | "),
            ]),
        ];
        return rows
            .map((row) => row.map(escapeCsv).join(";"))
            .join("\r\n");
    }
    bomRow(line) {
        return [
            line.category,
            line.code,
            line.description,
            line.parameters,
            line.quantity,
            line.unit,
            line.confidence,
            line.status,
        ];
    }
}
//# sourceMappingURL=vcad-report-writer.js.map