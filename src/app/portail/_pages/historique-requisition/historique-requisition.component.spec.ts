import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HistoriqueRequisitionComponent } from './historique-requisition.component';

describe('HistoriqueRequisitionComponent', () => {
  let component: HistoriqueRequisitionComponent;
  let fixture: ComponentFixture<HistoriqueRequisitionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HistoriqueRequisitionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HistoriqueRequisitionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
