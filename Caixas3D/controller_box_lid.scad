// Tampa de 3 mm da caixa controladora com nervura de encaixe e inclinação frontal de 45°
// Projetada para impressão com o topo voltado para a placa texturizada (PEI/PTFE)

/* [Dimensões da Tampa] */
// Largura externa da tampa (mm)
box_width = 116;
// Profundidade da base da tampa (Y_local = -33..+33, encaixa no topo do corpo) (mm)
box_depth_bottom = 66;
// Espessura da tampa (mm)
lid_thickness = 2.5;
// Ângulo da face frontal inclinada (acompanha os 45° do corpo) (graus)
front_slope_angle = 45;
// Raio externo dos cantos (mm)
outer_corner_radius = 10;
// Chanfro 45° nas bordas superiores (imprime limpo de cabeça para baixo na placa texturizada) (mm)
top_chamfer = 0.8;

/* [Furos dos Parafusos] */
// Distância do centro do parafuso até as bordas superiores da tampa (mm)
screw_corner_inset = 10;
// Diâmetro do furo passante do parafuso M3 (mm)
screw_through_diameter = 3.2;
// Diâmetro da cabeça do parafuso M3 (mm)
screw_head_diameter = 6.0;
// Tipo de alojamento da cabeça do parafuso
screw_head_type = "countersunk"; // ["countersunk": Escareado 90° M3 (rente / ideal p/ placa texturizada), "counterbore": Rebaixo cilíndrico raso, "none": Furo passante simples]

/* [Nervura de Encaixe Interno] */
// Ativar nervura de encaixe dentro do corpo da caixa
lip_enabled = true;
// Altura da nervura descendo para dentro do corpo (mm)
lip_height = 2;
// Espessura da parede da nervura (mm)
lip_thickness = 2.0;
// Folga radial entre a nervura e a parede interna do corpo (mm)
lip_clearance = 0.35;
// Chanfro guia de 45° na ponta inferior da nervura para facilitar o encaixe (mm)
lip_chamfer = 0.5;
// Espessura das paredes laterais/traseira do corpo (referência para posicionar a nervura) (mm)
body_wall_thickness = 3.0;
// Espessura perpendicular da parede frontal 45° do corpo (mm)
body_front_wall_thickness = 5.2;
// Diâmetro de folga ao redor das torres dos parafusos (Ø 10 mm + folga) (mm)
screw_boss_clearance_diameter = 11.2;

/* [Impressão e Texto Opcional na Face Superior] */
// Girar 180° para colocar o topo em Z=0 pronto para fatiar na placa texturizada PTFE/PEI
print_orientation = false;
// Texto em baixo relevo na face superior para troca de cor (deixe "" para sem texto)
lid_text = "";
// Tamanho da fonte do texto (mm)
lid_text_size = 12.0;
// Profundidade do baixo relevo do texto (ideal: 2 camadas = 0,4 mm) (mm)
lid_text_depth = 0.4;
// Nome da fonte instalada no sistema
lid_text_font = "Liberation Sans:style=Bold";

/* [Qualidade da Malha] */
$fn = 64;

function ctrl_lid_thickness() = lid_thickness;

module rounded_rect(w, d, r) {
    dx = w / 2 - r;
    dy = d / 2 - r;
    hull() {
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * dx, sy * dy])
                circle(r = r);
        }
    }
}

module lid_outer_shell() {
    z_mid = lid_thickness - top_chamfer;
    slope_mid = z_mid / tan(front_slope_angle);
    slope_top = lid_thickness / tan(front_slope_angle);

    y_front_bot = -box_depth_bottom / 2;
    y_rear_bot = box_depth_bottom / 2;

    // Fatiamento em 3 níveis: mantém 45° contínuos na frente e chanfro 45° de 0,8 mm no topo
    d_mid = y_rear_bot - (y_front_bot + slope_mid);
    yc_mid = (y_front_bot + slope_mid + y_rear_bot) / 2;

    y_front_top = y_front_bot + slope_top;
    y_rear_top = y_rear_bot - top_chamfer;
    d_top = y_rear_top - y_front_top;
    yc_top = (y_front_top + y_rear_top) / 2;
    r_top = max(1, outer_corner_radius - top_chamfer);

    hull() {
        linear_extrude(height = 0.01)
            rounded_rect(box_width, box_depth_bottom, outer_corner_radius);

        if (top_chamfer > 0) {
            translate([0, yc_mid, z_mid])
                linear_extrude(height = 0.01)
                    rounded_rect(box_width, d_mid, outer_corner_radius);
        }

        translate([0, yc_top, lid_thickness - 0.01])
            linear_extrude(height = 0.01)
                rounded_rect(box_width - 2 * top_chamfer, d_top, r_top);
    }
}

module lid_alignment_lip() {
    x_in = box_width / 2 - body_wall_thickness;
    y_in_rear = box_depth_bottom / 2 - body_wall_thickness;
    y_in_front = -box_depth_bottom / 2 + body_front_wall_thickness / sin(front_slope_angle);

    lip_w = 2 * (x_in - lip_clearance);
    lip_y_rear = y_in_rear - lip_clearance;
    lip_y_front = y_in_front + lip_clearance;
    lip_d = lip_y_rear - lip_y_front;
    lip_yc = (lip_y_front + lip_y_rear) / 2;
    lip_r = max(1, outer_corner_radius - body_wall_thickness - lip_clearance);

    sx_off = box_width / 2 - screw_corner_inset;
    y_screw_rear = box_depth_bottom / 2 - screw_corner_inset;
    y_screw_front = -box_depth_bottom / 2 + lid_thickness / tan(front_slope_angle) + screw_corner_inset;

    c = min(lip_chamfer, lip_height - 0.5, lip_thickness - 0.4);

    difference() {
        // Anel da nervura com chanfro guia na ponta inferior (-lip_height)
        union() {
            if (c > 0) {
                hull() {
                    translate([0, lip_yc, -lip_height])
                        linear_extrude(height = 0.01)
                            rounded_rect(lip_w - 2 * c, lip_d - 2 * c, max(0.5, lip_r - c));
                    translate([0, lip_yc, -lip_height + c])
                        linear_extrude(height = 0.01)
                            rounded_rect(lip_w, lip_d, lip_r);
                }
            }
            translate([0, lip_yc, -lip_height + c])
                linear_extrude(height = lip_height - c + 0.1)
                    rounded_rect(lip_w, lip_d, lip_r);
        }

        // Recorte interno formando a parede da nervura
        translate([0, lip_yc, -lip_height - 1])
            linear_extrude(height = lip_height + 2)
                rounded_rect(lip_w - 2 * lip_thickness, lip_d - 2 * lip_thickness, max(0.5, lip_r - lip_thickness));

        // Recortes ao redor das 4 torres dos parafusos no corpo (sem deixar pontas nos cantos)
        translate([0, 0, -lip_height - 1])
            linear_extrude(height = lip_height + 2)
                for (sx = [-1, 1]) {
                    // Torres frontais (contorna até a parede lateral ±X e borda frontal)
                    hull() {
                        translate([sx * sx_off, y_screw_front])
                            circle(d = screw_boss_clearance_diameter);
                        translate([sx * (box_width / 2), y_screw_front])
                            circle(d = screw_boss_clearance_diameter);
                        translate([sx * sx_off, -box_depth_bottom / 2])
                            circle(d = screw_boss_clearance_diameter);
                        translate([sx * (box_width / 2), -box_depth_bottom / 2])
                            circle(d = screw_boss_clearance_diameter);
                    }
                    // Torres traseiras (contorna até a parede lateral ±X e traseira +Y)
                    hull() {
                        translate([sx * sx_off, y_screw_rear])
                            circle(d = screw_boss_clearance_diameter);
                        translate([sx * (box_width / 2), y_screw_rear])
                            circle(d = screw_boss_clearance_diameter);
                        translate([sx * sx_off, box_depth_bottom / 2])
                            circle(d = screw_boss_clearance_diameter);
                        translate([sx * (box_width / 2), box_depth_bottom / 2])
                            circle(d = screw_boss_clearance_diameter);
                    }
                }
    }
}

module screw_holes() {
    sx_off = box_width / 2 - screw_corner_inset;
    y_screw_rear = box_depth_bottom / 2 - screw_corner_inset;
    y_screw_front = -box_depth_bottom / 2 + lid_thickness / tan(front_slope_angle) + screw_corner_inset;

    for (sx = [-1, 1], y_sc = [y_screw_front, y_screw_rear]) {
        translate([sx * sx_off, y_sc, 0]) {
            // Furo passante M3
            translate([0, 0, -1])
                cylinder(h = lid_thickness + 2, d = screw_through_diameter);

            if (screw_head_type == "countersunk") {
                // Escareado 90° rente ao topo (imprime em 45° sem suportes de cabeça p/ baixo)
                cs_h = (screw_head_diameter - screw_through_diameter) / 2;
                translate([0, 0, lid_thickness - cs_h])
                    cylinder(h = cs_h + 0.2, d1 = screw_through_diameter, d2 = screw_head_diameter + 0.4);
            } else if (screw_head_type == "counterbore") {
                translate([0, 0, max(1.0, lid_thickness - 1.5)])
                    cylinder(h = 2.5, d = screw_head_diameter);
            }
        }
    }
}

module controller_box_lid() {
    difference() {
        union() {
            lid_outer_shell();
            if (lip_enabled) {
                lid_alignment_lip();
            }
        }

        screw_holes();

        // Texto opcional em baixo relevo na face superior (Y centralizado na área útil plana)
        if (lid_text != "") {
            y_text = (lid_thickness / tan(front_slope_angle) - top_chamfer) / 2;
            translate([0, y_text, lid_thickness - lid_text_depth])
                linear_extrude(height = lid_text_depth + 0.5)
                    text(lid_text, size = lid_text_size, font = lid_text_font, halign = "center", valign = "center");
        }
    }
}

if (print_orientation) {
    translate([0, 0, lid_thickness])
        rotate([180, 0, 0])
            controller_box_lid();
} else {
    controller_box_lid();
}
